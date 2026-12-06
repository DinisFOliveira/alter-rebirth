/**
 * A small DEFLATE decoder (RFC 1951), for reading PDFs on the phone: zlib or raw data in, bytes out.
 * Written for clarity over speed; a plan PDF is a few hundred KB at most. A damaged stream gives back
 * what could be read up to the damage.
 */

const LEN_BASE = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258];
const LEN_EXTRA = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
const DIST_BASE = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577];
const DIST_EXTRA = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13];
const CL_ORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];

/** Canonical Huffman table: how many codes of each length, and the symbols in code order. */
function table(lengths) {
  const count = new Uint16Array(16);
  for (const l of lengths) count[l] += 1;
  count[0] = 0;
  const offs = new Uint16Array(16);
  for (let l = 1; l < 15; l += 1) offs[l + 1] = offs[l] + count[l];
  const symbol = new Uint16Array(lengths.length);
  lengths.forEach((l, sym) => {
    if (l) symbol[offs[l]++] = sym;
  });
  return { count, symbol };
}

let fixedTables = null;
function fixed() {
  if (!fixedTables) {
    const lit = new Array(288);
    for (let i = 0; i < 288; i += 1) lit[i] = i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8;
    fixedTables = { lit: table(lit), dist: table(new Array(30).fill(5)) };
  }
  return fixedTables;
}

/** Inflates `data` (a Uint8Array). Skips a zlib header when there is one. */
export function inflate(data) {
  let pos = 0;
  // zlib header: compression method 8 and a header checksum divisible by 31.
  if (data.length > 2 && (data[0] & 0x0f) === 8 && ((data[0] << 8) | data[1]) % 31 === 0) {
    pos = data[1] & 0x20 ? 6 : 2;
  }
  let bitBuf = 0;
  let bitCnt = 0;
  let out = new Uint8Array(Math.max(1024, data.length * 4));
  let size = 0;

  const need = (n) => {
    if (size + n <= out.length) return;
    let cap = out.length * 2;
    while (cap < size + n) cap *= 2;
    const bigger = new Uint8Array(cap);
    bigger.set(out.subarray(0, size));
    out = bigger;
  };
  const bits = (n) => {
    let val = bitBuf;
    while (bitCnt < n) {
      if (pos >= data.length) throw new Error('end of data');
      val |= data[pos++] << bitCnt;
      bitCnt += 8;
    }
    bitBuf = val >>> n;
    bitCnt -= n;
    return val & ((1 << n) - 1);
  };
  const decode = (h) => {
    let code = 0;
    let first = 0;
    let index = 0;
    for (let len = 1; len < 16; len += 1) {
      code |= bits(1);
      const count = h.count[len];
      if (code - count < first) return h.symbol[index + (code - first)];
      index += count;
      first = (first + count) << 1;
      code <<= 1;
    }
    throw new Error('bad code');
  };

  const codes = (lit, dist) => {
    for (;;) {
      const sym = decode(lit);
      if (sym < 256) {
        need(1);
        out[size++] = sym;
      } else if (sym === 256) {
        return;
      } else {
        const li = sym - 257;
        if (li >= 29) throw new Error('bad length');
        const len = LEN_BASE[li] + bits(LEN_EXTRA[li]);
        const di = decode(dist);
        if (di >= 30) throw new Error('bad distance');
        const back = DIST_BASE[di] + bits(DIST_EXTRA[di]);
        if (back > size) throw new Error('distance too far');
        need(len);
        for (let i = 0; i < len; i += 1) {
          out[size] = out[size - back];
          size += 1;
        }
      }
    }
  };

  const dynamic = () => {
    const nlen = bits(5) + 257;
    const ndist = bits(5) + 1;
    const ncode = bits(4) + 4;
    const cl = new Array(19).fill(0);
    for (let i = 0; i < ncode; i += 1) cl[CL_ORDER[i]] = bits(3);
    const clTable = table(cl);
    const lengths = [];
    while (lengths.length < nlen + ndist) {
      const sym = decode(clTable);
      if (sym < 16) lengths.push(sym);
      else if (sym === 16) {
        if (!lengths.length) throw new Error('repeat with no length');
        const prev = lengths[lengths.length - 1];
        for (let r = 3 + bits(2); r > 0; r -= 1) lengths.push(prev);
      } else {
        for (let r = sym === 17 ? 3 + bits(3) : 11 + bits(7); r > 0; r -= 1) lengths.push(0);
      }
    }
    codes(table(lengths.slice(0, nlen)), table(lengths.slice(nlen, nlen + ndist)));
  };

  try {
    let last = 0;
    while (!last) {
      last = bits(1);
      const type = bits(2);
      if (type === 0) {
        bitBuf = 0;
        bitCnt = 0;
        if (pos + 4 > data.length) throw new Error('end of data');
        const len = data[pos] | (data[pos + 1] << 8);
        pos += 4;
        const n = Math.min(len, data.length - pos);
        need(n);
        out.set(data.subarray(pos, pos + n), size);
        size += n;
        pos += n;
      } else if (type === 1) {
        codes(fixed().lit, fixed().dist);
      } else if (type === 2) {
        dynamic();
      } else {
        throw new Error('bad block type');
      }
    }
  } catch {
    // Damaged or cut short: keep what was read.
  }
  return out.slice(0, size);
}
