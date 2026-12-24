/**
 * SHA-256, SHA-512 and HMAC-SHA-512, which Kraken asks every question to be signed with (see kraken.js). React Native
 * has none of them, and this is small enough not to bring in a library for it. Bytes in and out, as Uint8Array.
 */
const PRIMES = [];
for (let n = 2; PRIMES.length < 80; n += 1) if (PRIMES.every((p) => n % p)) PRIMES.push(n);

/** The first 64 bits after the point of the square (2n) or cube (3n) root of a prime: where the standard takes its constants from. */
function rootBits(prime, nth) {
  const target = BigInt(prime) << (64n * nth);
  let [low, high] = [0n, 1n << 70n];
  while (high - low > 1n) {
    const mid = (low + high) >> 1n;
    if (mid * mid * (nth === 3n ? mid : 1n) <= target) low = mid;
    else high = mid;
  }
  return BigInt.asUintN(64, low);
}

const kind = (bits, rounds, turns) => {
  const cut = (x) => x >> BigInt(64 - bits);
  return { bits, start: PRIMES.slice(0, 8).map((p) => cut(rootBits(p, 2n))), keys: PRIMES.slice(0, rounds).map((p) => cut(rootBits(p, 3n))), turns };
};
// How far each step turns its word, from the standard (FIPS 180-4). The last one of the first two is a shift.
const KINDS = {
  256: () => kind(32, 64, [[7n, 18n, 3n], [17n, 19n, 10n], [6n, 11n, 25n], [2n, 13n, 22n]]),
  512: () => kind(64, 80, [[1n, 8n, 7n], [19n, 61n, 6n], [14n, 18n, 41n], [28n, 34n, 39n]]),
};
const made = {};

function digest(size, bytes) {
  const { bits, start, keys, turns } = (made[size] ??= KINDS[size]());
  const width = BigInt(bits);
  const word = bits / 8;
  const block = word * 16;
  const wrap = (x) => BigInt.asUintN(bits, x);
  const turn = (x, n) => (x >> n) | wrap(x << (width - n));
  const mix = (x, [a, b, c]) => turn(x, a) ^ turn(x, b) ^ turn(x, c);
  const slide = (x, [a, b, c]) => turn(x, a) ^ turn(x, b) ^ (x >> c);

  // The message, a 1 bit, zeros, and its length in bits at the very end.
  const padded = new Uint8Array(Math.ceil((bytes.length + 1 + word * 2) / block) * block);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  new DataView(padded.buffer).setUint32(padded.length - 4, bytes.length * 8);

  const hash = [...start];
  for (let at = 0; at < padded.length; at += block) {
    const w = [];
    for (let i = 0; i < keys.length; i += 1) {
      if (i < 16) w.push(padded.subarray(at + i * word, at + (i + 1) * word).reduce((n, byte) => (n << 8n) | BigInt(byte), 0n));
      else w.push(wrap(w[i - 16] + slide(w[i - 15], turns[0]) + w[i - 7] + slide(w[i - 2], turns[1])));
    }
    let [a, b, c, d, e, f, g, h] = hash;
    for (let i = 0; i < keys.length; i += 1) {
      const one = h + mix(e, turns[2]) + ((e & f) ^ (wrap(~e) & g)) + keys[i] + w[i];
      const two = mix(a, turns[3]) + ((a & b) ^ (a & c) ^ (b & c));
      [a, b, c, d, e, f, g, h] = [wrap(one + two), a, b, c, wrap(d + one), e, f, g];
    }
    [a, b, c, d, e, f, g, h].forEach((x, i) => {
      hash[i] = wrap(hash[i] + x);
    });
  }
  return Uint8Array.from(hash.flatMap((x) => Array.from({ length: word }, (_, i) => Number((x >> BigInt(bits - 8 * (i + 1))) & 255n))));
}

export const sha256 = (bytes) => digest(256, bytes);
export const sha512 = (bytes) => digest(512, bytes);

export const join = (a, b) => {
  const out = new Uint8Array(a.length + b.length);
  out.set(a);
  out.set(b, a.length);
  return out;
};

/** The message, signed with the key. */
export function hmacSha512(key, message) {
  const pad = new Uint8Array(128);
  pad.set(key.length > 128 ? sha512(key) : key);
  const inner = sha512(join(pad.map((b) => b ^ 0x36), message));
  return sha512(join(pad.map((b) => b ^ 0x5c), inner));
}
