/**
 * The text of a PDF, read on the phone, so the app can find the plan code an AI put in it.
 *
 * Covers what AI tools and browsers make: Flate, ASCII85 and hex streams, object streams, the page
 * tree, simple fonts (WinAnsi, Differences) and Type0 fonts with a ToUnicode map, Tj/TJ text and
 * form XObjects. Lines come from where the text sits on the page. It is not a full PDF reader:
 * encrypted files and scanned pages give no text, and the app then asks for the pasted code instead.
 */
import { inflate } from './inflate';

class Ref {
  constructor(n) {
    this.n = n;
  }
}
class PdfString {
  constructor(s) {
    this.s = s; // bytes as a latin1 string
  }
}
class Stream {
  constructor(dict, start, end) {
    this.dict = dict;
    this.start = start;
    this.end = end;
  }
}

const WS = new Set([0, 9, 10, 12, 13, 32]);
const DELIM = new Set([40, 41, 60, 62, 91, 93, 123, 125, 47, 37]); // ( ) < > [ ] { } / %
const NUMBER = /^[+-]?(\d+\.?\d*|\.\d+)$/;
const ID = [1, 0, 0, 1, 0, 0];

/** Bytes to a string with one char per byte. */
function latin1(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 8192) {
    s += String.fromCharCode.apply(null, Array.from(bytes.subarray(i, i + 8192)));
  }
  return s;
}

// ---------- Syntax ----------

function skip(c) {
  const s = c.s;
  for (;;) {
    const ch = s.charCodeAt(c.i);
    if (WS.has(ch)) c.i += 1;
    else if (ch === 37) {
      while (c.i < s.length && s[c.i] !== '\n' && s[c.i] !== '\r') c.i += 1;
    } else return;
  }
}

function word(c) {
  const s = c.s;
  const start = c.i;
  while (c.i < s.length) {
    const ch = s.charCodeAt(c.i);
    if (WS.has(ch) || DELIM.has(ch)) break;
    c.i += 1;
  }
  return s.slice(start, c.i);
}

function literal(c) {
  const s = c.s;
  c.i += 1;
  let depth = 1;
  let out = '';
  while (c.i < s.length) {
    const ch = s[c.i++];
    if (ch === '\\') {
      const n = s[c.i++];
      if (n === 'n') out += '\n';
      else if (n === 'r') out += '\r';
      else if (n === 't') out += '\t';
      else if (n === 'b') out += '\b';
      else if (n === 'f') out += '\f';
      else if (n === '\r') {
        if (s[c.i] === '\n') c.i += 1;
      } else if (n === '\n') {
        // a line continuation
      } else if (n >= '0' && n <= '7') {
        let oct = n;
        while (oct.length < 3 && s[c.i] >= '0' && s[c.i] <= '7') oct += s[c.i++];
        out += String.fromCharCode(parseInt(oct, 8) & 255);
      } else if (n !== undefined) out += n;
    } else if (ch === '(') {
      depth += 1;
      out += ch;
    } else if (ch === ')') {
      depth -= 1;
      if (!depth) break;
      out += ch;
    } else out += ch;
  }
  return out;
}

function hexString(c) {
  const s = c.s;
  c.i += 1;
  let digits = '';
  while (c.i < s.length && s[c.i] !== '>') {
    const ch = s[c.i++];
    if (/[0-9a-fA-F]/.test(ch)) digits += ch;
  }
  c.i += 1;
  if (digits.length % 2) digits += '0';
  let out = '';
  for (let i = 0; i < digits.length; i += 2) out += String.fromCharCode(parseInt(digits.substr(i, 2), 16));
  return out;
}

/**
 * One PDF value at the cursor. Names are strings starting with '/', dictionaries are plain objects
 * (keys without the slash), keywords come back as { op }. `refs` reads "12 0 R" as a reference
 * (in a page's content there are none).
 */
function value(c, refs = true, depth = 0) {
  if (depth > 64) throw new Error('nested too deep');
  skip(c);
  const s = c.s;
  const ch = s[c.i];
  if (ch === '/') {
    c.i += 1;
    return `/${word(c).replace(/#([0-9a-fA-F]{2})/g, (_, h) => String.fromCharCode(parseInt(h, 16)))}`;
  }
  if (ch === '(') return new PdfString(literal(c));
  if (ch === '<') {
    if (s[c.i + 1] !== '<') return new PdfString(hexString(c));
    c.i += 2;
    const d = Object.create(null);
    for (;;) {
      skip(c);
      if (c.i >= s.length) return d;
      if (s[c.i] === '>' && s[c.i + 1] === '>') {
        c.i += 2;
        return d;
      }
      const k = value(c, refs, depth + 1);
      if (typeof k === 'string' && k[0] === '/') d[k.slice(1)] = value(c, refs, depth + 1);
    }
  }
  if (ch === '[') {
    c.i += 1;
    const a = [];
    for (;;) {
      skip(c);
      if (c.i >= s.length) return a;
      if (s[c.i] === ']') {
        c.i += 1;
        return a;
      }
      a.push(value(c, refs, depth + 1));
    }
  }
  const w = word(c);
  if (NUMBER.test(w)) {
    if (refs && /^\d+$/.test(w)) {
      const save = c.i;
      skip(c);
      const gen = word(c);
      if (/^\d+$/.test(gen)) {
        skip(c);
        const after = s.charCodeAt(c.i + 1);
        if (s[c.i] === 'R' && (c.i + 1 >= s.length || WS.has(after) || DELIM.has(after))) {
          c.i += 1;
          return new Ref(Number(w));
        }
      }
      c.i = save;
    }
    return Number(w);
  }
  if (w === 'true') return true;
  if (w === 'false') return false;
  if (w === 'null') return null;
  if (!w) {
    c.i += 1; // a stray delimiter
    return null;
  }
  return { op: w };
}

// ---------- Filters ----------

function ascii85(bytes) {
  const out = [];
  let tuple = 0;
  let count = 0;
  const push = (t, n) => {
    const b = [Math.floor(t / 16777216) % 256, Math.floor(t / 65536) % 256, Math.floor(t / 256) % 256, t % 256];
    for (let k = 0; k < n; k += 1) out.push(b[k]);
  };
  for (let i = 0; i < bytes.length; i += 1) {
    const ch = bytes[i];
    if (ch === 0x7e) break; // ~> ends the data
    if (ch <= 32) continue;
    if (ch === 0x7a && count === 0) {
      out.push(0, 0, 0, 0);
      continue;
    }
    if (ch < 33 || ch > 117) continue;
    tuple = tuple * 85 + (ch - 33);
    count += 1;
    if (count === 5) {
      push(tuple, 4);
      tuple = 0;
      count = 0;
    }
  }
  if (count > 1) {
    for (let k = count; k < 5; k += 1) tuple = tuple * 85 + 84;
    push(tuple, count - 1);
  }
  return Uint8Array.from(out);
}

function asciiHex(bytes) {
  const digits = latin1(bytes).replace(/>[\s\S]*$/, '').replace(/[^0-9a-fA-F]/g, '');
  const even = digits.length % 2 ? `${digits}0` : digits;
  const out = new Uint8Array(even.length / 2);
  for (let i = 0; i < out.length; i += 1) out[i] = parseInt(even.substr(i * 2, 2), 16);
  return out;
}

/** PNG predictors (Predictor 10–15), used by some writers on object streams. */
function unpredict(data, p) {
  const pred = typeof p?.Predictor === 'number' ? p.Predictor : 1;
  if (pred < 10) return data;
  const colors = p.Colors ?? 1;
  const bpc = p.BitsPerComponent ?? 8;
  const cols = p.Columns ?? 1;
  const bpp = Math.max(1, Math.ceil((colors * bpc) / 8));
  const rowLen = Math.ceil((colors * bpc * cols) / 8);
  const rows = Math.floor(data.length / (rowLen + 1));
  const out = new Uint8Array(rows * rowLen);
  let prev = new Uint8Array(rowLen);
  for (let r = 0; r < rows; r += 1) {
    const type = data[r * (rowLen + 1)];
    const row = data.subarray(r * (rowLen + 1) + 1, (r + 1) * (rowLen + 1));
    const cur = out.subarray(r * rowLen, (r + 1) * rowLen);
    for (let i = 0; i < rowLen; i += 1) {
      const a = i >= bpp ? cur[i - bpp] : 0;
      const b = prev[i];
      const c = i >= bpp ? prev[i - bpp] : 0;
      let v = row[i];
      if (type === 1) v += a;
      else if (type === 2) v += b;
      else if (type === 3) v += (a + b) >> 1;
      else if (type === 4) {
        const pp = a + b - c;
        const pa = Math.abs(pp - a);
        const pb = Math.abs(pp - b);
        const pc = Math.abs(pp - c);
        v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      cur[i] = v & 255;
    }
    prev = cur;
  }
  return out;
}

// ---------- Fonts ----------

// WinAnsi codes 128–159 (the rest is Latin-1).
const WIN_ANSI_HIGH = '€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008dŽ\u008f\u0090‘’“”•–—˜™š›œ\u009džŸ';

function baseTable(name) {
  const t = new Array(256);
  for (let i = 0; i < 256; i += 1) t[i] = i < 32 ? '' : String.fromCharCode(i);
  for (let i = 0; i < 32; i += 1) t[128 + i] = WIN_ANSI_HIGH[i];
  if (name === '/StandardEncoding') {
    t[0x27] = '’';
    t[0x60] = '‘';
  }
  return t;
}

// Glyph names for the characters a plan code uses (the Adobe names), plus a few common extras.
const GLYPHS = {
  space: ' ', exclam: '!', quotedbl: '"', numbersign: '#', dollar: '$', percent: '%', ampersand: '&',
  quotesingle: "'", quoteright: '’', quoteleft: '‘', parenleft: '(', parenright: ')', asterisk: '*',
  plus: '+', comma: ',', hyphen: '-', minus: '−', period: '.', slash: '/', zero: '0', one: '1', two: '2',
  three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8', nine: '9', colon: ':',
  semicolon: ';', less: '<', equal: '=', greater: '>', question: '?', at: '@', bracketleft: '[',
  backslash: '\\', bracketright: ']', asciicircum: '^', underscore: '_', grave: '`', braceleft: '{',
  bar: '|', braceright: '}', asciitilde: '~', quotedblleft: '“', quotedblright: '”', endash: '–',
  emdash: '—', bullet: '•', ellipsis: '…', degree: '°', multiply: '×', fi: 'fi', fl: 'fl',
  aacute: 'á', agrave: 'à', acircumflex: 'â', atilde: 'ã', ccedilla: 'ç', eacute: 'é', ecircumflex: 'ê',
  iacute: 'í', oacute: 'ó', ocircumflex: 'ô', otilde: 'õ', uacute: 'ú', Aacute: 'Á', Agrave: 'À',
  Acircumflex: 'Â', Atilde: 'Ã', Ccedilla: 'Ç', Eacute: 'É', Ecircumflex: 'Ê', Iacute: 'Í', Oacute: 'Ó',
  Ocircumflex: 'Ô', Otilde: 'Õ', Uacute: 'Ú',
};

function glyphChar(name) {
  if (GLYPHS[name] !== undefined) return GLYPHS[name];
  if (/^[A-Za-z]$/.test(name)) return name;
  const uni = /^uni([0-9A-Fa-f]{4})/.exec(name) || /^u([0-9A-Fa-f]{4,6})$/.exec(name);
  if (uni) return String.fromCodePoint(parseInt(uni[1], 16));
  return undefined;
}

/** UTF-16BE hex to a string; `add` moves the last code unit along (for bfrange). */
function utf16(hex, add = 0) {
  const units = [];
  for (let i = 0; i + 4 <= hex.length; i += 4) units.push(parseInt(hex.substr(i, 4), 16));
  if (hex.length % 4 === 2) units.push(parseInt(hex.slice(-2), 16));
  if (!units.length) return '';
  units[units.length - 1] += add;
  return String.fromCharCode(...units);
}

function parseCMap(text) {
  const single = new Map();
  const ranges = [];
  let codeLen = 0;
  let m;
  const spaces = /begincodespacerange([\s\S]*?)endcodespacerange/g;
  while ((m = spaces.exec(text))) {
    const h = /<([0-9a-fA-F]+)>/.exec(m[1]);
    if (h && !codeLen) codeLen = Math.ceil(h[1].length / 2);
  }
  const chars = /beginbfchar([\s\S]*?)endbfchar/g;
  while ((m = chars.exec(text))) {
    const pair = /<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]*)>/g;
    let p;
    while ((p = pair.exec(m[1]))) single.set(parseInt(p[1], 16), utf16(p[2]));
  }
  const spans = /beginbfrange([\s\S]*?)endbfrange/g;
  while ((m = spans.exec(text))) {
    const span = /<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>\s*(<[0-9a-fA-F]*>|\[[^\]]*\])/g;
    let p;
    while ((p = span.exec(m[1]))) {
      const lo = parseInt(p[1], 16);
      const hi = parseInt(p[2], 16);
      if (p[3][0] === '[') {
        const item = /<([0-9a-fA-F]*)>/g;
        let q;
        let k = 0;
        while ((q = item.exec(p[3]))) single.set(lo + k++, utf16(q[1]));
      } else ranges.push([lo, hi, p[3].slice(1, -1)]);
    }
  }
  return {
    codeLen,
    get(code) {
      const s = single.get(code);
      if (s !== undefined) return s;
      for (const [lo, hi, dst] of ranges) if (code >= lo && code <= hi) return utf16(dst, code - lo);
      return undefined;
    },
  };
}

// ---------- Text on the page ----------

const mul = (m, n) => [
  m[0] * n[0] + m[1] * n[2],
  m[0] * n[1] + m[1] * n[3],
  m[2] * n[0] + m[3] * n[2],
  m[2] * n[1] + m[3] * n[3],
  m[4] * n[0] + m[5] * n[2] + n[4],
  m[4] * n[1] + m[5] * n[3] + n[5],
];
const move = (m, x, y) => mul([1, 0, 0, 1, x, y], m);

/** Collects text runs into lines: a new line when the baseline moves, a space across a gap. */
function lineWriter() {
  const parts = [];
  let lastY = null;
  let lastEnd = 0;
  let lastSize = 0;
  return {
    add(text, start, endX, size) {
      const sz = Math.max(size, 0.5);
      if (lastY != null) {
        if (Math.abs(start.y - lastY) > Math.max(sz, lastSize) * 0.6) parts.push('\n');
        else if (text && start.x - lastEnd > sz * 0.22) {
          const tail = parts[parts.length - 1] || '';
          if (!/\s$/.test(tail) && !/^\s/.test(text)) parts.push(' ');
        }
      }
      if (text) parts.push(text);
      lastY = start.y;
      lastEnd = endX;
      lastSize = sz;
    },
    page() {
      parts.push('\n');
      lastY = null;
    },
    text: () => parts.join(''),
  };
}

/** The text of a PDF (a Uint8Array). Throws when it isn't a PDF or is encrypted. */
export function pdfToText(bytes) {
  const src = latin1(bytes);
  const head = src.indexOf('%PDF');
  if (head < 0 || head > 1024) throw new Error('not a PDF');

  // Every object, found by scanning for "n g obj" (no need to trust the xref table).
  const objs = new Map();
  const find = /(\d+)\s+(\d+)\s+obj\b/g;
  let m;
  while ((m = find.exec(src))) {
    const c = { s: src, i: m.index + m[0].length };
    try {
      const v = value(c);
      skip(c);
      if (src.startsWith('stream', c.i) && v && typeof v === 'object' && !Array.isArray(v)) {
        let start = c.i + 6;
        if (src[start] === '\r') start += 1;
        if (src[start] === '\n') start += 1;
        let end = -1;
        if (typeof v.Length === 'number' && /^\s*endstream/.test(src.substr(start + v.Length, 40))) end = start + v.Length;
        if (end < 0) {
          end = src.indexOf('endstream', start);
          if (end < 0) end = src.length;
          if (src[end - 1] === '\n') end -= 1;
          if (src[end - 1] === '\r') end -= 1;
        }
        objs.set(Number(m[1]), new Stream(v, start, end));
        find.lastIndex = end; // don't look for objects inside the stream's data
      } else {
        objs.set(Number(m[1]), v);
        find.lastIndex = Math.max(find.lastIndex, c.i);
      }
    } catch {
      // a broken object: skip it
    }
  }

  const resolve = (v, depth = 0) => (v instanceof Ref && depth < 32 ? resolve(objs.get(v.n) ?? null, depth + 1) : v);

  const decode = (st) => {
    let data = bytes.subarray(st.start, st.end);
    let filters = resolve(st.dict.Filter);
    let parms = resolve(st.dict.DecodeParms ?? st.dict.DP);
    if (!filters) return data;
    if (!Array.isArray(filters)) {
      filters = [filters];
      parms = [parms];
    } else if (!Array.isArray(parms)) parms = filters.map(() => parms);
    filters.forEach((f, k) => {
      const p = resolve(parms[k]);
      if (f === '/FlateDecode' || f === '/Fl') data = unpredict(inflate(data), p);
      else if (f === '/ASCII85Decode' || f === '/A85') data = ascii85(data);
      else if (f === '/ASCIIHexDecode' || f === '/AHx') data = asciiHex(data);
      else throw new Error(`unsupported filter ${f}`);
    });
    return data;
  };

  if (/\/Encrypt\s+\d+\s+\d+\s+R/.test(src) || /\/Encrypt\s*<</.test(src)) throw new Error('encrypted');

  // Objects packed in object streams.
  for (const v of [...objs.values()]) {
    if (!(v instanceof Stream) || v.dict.Type !== '/ObjStm') continue;
    try {
      const data = latin1(decode(v));
      const c = { s: data, i: 0 };
      const pairs = [];
      for (let k = 0; k < (v.dict.N || 0); k += 1) pairs.push([value(c, false), value(c, false)]);
      for (const [num, off] of pairs) {
        if (objs.has(num) || typeof off !== 'number') continue;
        objs.set(num, value({ s: data, i: (v.dict.First || 0) + off }));
      }
    } catch {
      // unreadable: skip it
    }
  }

  // Pages in order, each with its (inherited) resources.
  const pages = [];
  const walk = (node, res, depth) => {
    const n = resolve(node);
    if (!n || typeof n !== 'object' || n instanceof Stream || depth > 40) return;
    const r = n.Resources !== undefined ? n.Resources : res;
    const kids = resolve(n.Kids);
    if (Array.isArray(kids)) kids.forEach((k) => walk(k, r, depth + 1));
    else pages.push({ page: n, res: r });
  };
  let catalog = null;
  for (const v of objs.values()) if (v && typeof v === 'object' && !(v instanceof Stream) && v.Type === '/Catalog') catalog = v;
  if (catalog) walk(catalog.Pages, undefined, 0);
  if (!pages.length) {
    [...objs.entries()]
      .sort((a, b) => a[0] - b[0])
      .forEach(([, v]) => {
        if (v && typeof v === 'object' && v.Type === '/Page') pages.push({ page: v, res: v.Resources });
      });
  }

  const fonts = new Map();
  const fontFor = (resources, name) => {
    const dict = resolve(resolve(resolve(resources)?.Font)?.[name.slice(1)]);
    if (!dict || typeof dict !== 'object') return null;
    if (!fonts.has(dict)) fonts.set(dict, makeFont(dict));
    return fonts.get(dict);
  };

  function makeFont(dict) {
    const baseFont = typeof dict.BaseFont === 'string' ? dict.BaseFont : '';
    const mono = /courier|mono|consol|menlo/i.test(baseFont);
    let cmap = null;
    const tu = resolve(dict.ToUnicode);
    if (tu instanceof Stream) {
      try {
        cmap = parseCMap(latin1(decode(tu)));
      } catch {
        cmap = null;
      }
    }
    if (dict.Subtype === '/Type0') {
      const desc = resolve(resolve(dict.DescendantFonts)?.[0]);
      const dw = typeof desc?.DW === 'number' ? desc.DW : 1000;
      const widths = new Map();
      const w = resolve(desc?.W);
      if (Array.isArray(w)) {
        for (let i = 0; i < w.length; ) {
          const first = resolve(w[i]);
          const next = resolve(w[i + 1]);
          if (Array.isArray(next)) {
            next.forEach((x, k) => widths.set(first + k, resolve(x)));
            i += 2;
          } else {
            const wd = resolve(w[i + 2]);
            for (let k = first; k <= next && k - first < 65536; k += 1) widths.set(k, wd);
            i += 3;
          }
        }
      }
      return { codeLen: cmap?.codeLen || 2, cmap, table: null, width: (code) => (widths.get(code) ?? dw) / 1000 };
    }
    const enc = resolve(dict.Encoding);
    const table = baseTable(typeof enc === 'string' ? enc : typeof enc?.BaseEncoding === 'string' ? enc.BaseEncoding : '/WinAnsiEncoding');
    const diffs = resolve(enc?.Differences);
    if (Array.isArray(diffs)) {
      let code = 0;
      for (const item of diffs) {
        const it = resolve(item);
        if (typeof it === 'number') code = it;
        else if (typeof it === 'string') {
          const ch = glyphChar(it.slice(1));
          if (ch !== undefined && code < 256) table[code] = ch;
          code += 1;
        }
      }
    }
    const first = typeof dict.FirstChar === 'number' ? dict.FirstChar : 0;
    const ws = resolve(dict.Widths);
    const fallback = mono ? 600 : 500;
    const width = (code) => {
      const v = Array.isArray(ws) ? resolve(ws[code - first]) : undefined;
      return (typeof v === 'number' ? v : fallback) / 1000;
    };
    return { codeLen: 1, cmap, table, width };
  }

  const out = lineWriter();

  function run(content, resources, startCtm, depth) {
    const c = { s: content, i: 0 };
    let ops = [];
    let ctm = startCtm;
    const stack = [];
    let ts = { font: null, size: 0, leading: 0, charSpace: 0, wordSpace: 0, scale: 1, rise: 0 };
    let tm = ID;
    let tlm = ID;
    const num = (v) => (typeof v === 'number' ? v : 0);
    const nextLine = () => {
      tlm = move(tlm, 0, -ts.leading);
      tm = tlm;
    };
    const point = () => {
      const M = mul(tm, ctm);
      return { x: ts.rise * M[2] + M[4], y: ts.rise * M[3] + M[5], size: ts.size * Math.hypot(M[2], M[3]) };
    };
    const show = (p) => {
      if (!(p instanceof PdfString) || !ts.font) return;
      const f = ts.font;
      const start = point();
      let text = '';
      for (let i = 0; i + f.codeLen <= p.s.length; i += f.codeLen) {
        let code = 0;
        for (let k = 0; k < f.codeLen; k += 1) code = code * 256 + p.s.charCodeAt(i + k);
        let ch = f.cmap ? f.cmap.get(code) : undefined;
        if (ch === undefined) ch = f.table ? f.table[code] : '';
        text += ch || '';
        const space = f.codeLen === 1 && code === 32 ? ts.wordSpace : 0;
        tm = move(tm, (f.width(code) * ts.size + ts.charSpace + space) * ts.scale, 0);
      }
      out.add(text.replace(/[\u0000-\u0008\u000b-\u001f]/g, ''), start, point().x, start.size);
    };

    while (c.i < content.length) {
      skip(c);
      if (c.i >= content.length) break;
      const ch = content[c.i];
      if (ch === '/' || ch === '(' || ch === '<' || ch === '[' || (ch >= '0' && ch <= '9') || ch === '-' || ch === '+' || ch === '.') {
        ops.push(value(c, false));
        continue;
      }
      const w = word(c);
      if (!w) {
        c.i += 1;
        continue;
      }
      if (w === 'true' || w === 'false' || w === 'null') {
        ops.push(w === 'true' ? true : w === 'false' ? false : null);
        continue;
      }
      try {
        switch (w) {
          case 'BI': {
            // An inline image: skip its data up to EI.
            const id = /\sID[\s]/g;
            id.lastIndex = c.i;
            const a = id.exec(content);
            const ei = /\sEI(?=[\s]|$)/g;
            ei.lastIndex = a ? a.index + 4 : c.i;
            const b = ei.exec(content);
            c.i = b ? b.index + 3 : content.length;
            break;
          }
          case 'q':
            stack.push({ ctm, ts: { ...ts } });
            break;
          case 'Q': {
            const g = stack.pop();
            if (g) {
              ctm = g.ctm;
              ts = g.ts;
            }
            break;
          }
          case 'cm':
            if (ops.length >= 6) ctm = mul(ops.slice(-6).map(num), ctm);
            break;
          case 'BT':
            tm = ID;
            tlm = ID;
            break;
          case 'Tf':
            ts.font = typeof ops[0] === 'string' ? fontFor(resources, ops[0]) : null;
            ts.size = num(ops[1]);
            break;
          case 'TD':
            ts.leading = -num(ops[1]);
            tlm = move(tlm, num(ops[0]), num(ops[1]));
            tm = tlm;
            break;
          case 'Td':
            tlm = move(tlm, num(ops[0]), num(ops[1]));
            tm = tlm;
            break;
          case 'Tm':
            if (ops.length >= 6) {
              tlm = ops.slice(-6).map(num);
              tm = tlm;
            }
            break;
          case 'T*':
            nextLine();
            break;
          case 'TL':
            ts.leading = num(ops[0]);
            break;
          case 'Tc':
            ts.charSpace = num(ops[0]);
            break;
          case 'Tw':
            ts.wordSpace = num(ops[0]);
            break;
          case 'Tz':
            ts.scale = num(ops[0]) / 100;
            break;
          case 'Ts':
            ts.rise = num(ops[0]);
            break;
          case 'Tj':
            show(ops[0]);
            break;
          case "'":
            nextLine();
            show(ops[0]);
            break;
          case '"':
            ts.wordSpace = num(ops[0]);
            ts.charSpace = num(ops[1]);
            nextLine();
            show(ops[2]);
            break;
          case 'TJ':
            for (const it of Array.isArray(ops[0]) ? ops[0] : []) {
              if (typeof it === 'number') tm = move(tm, (-it / 1000) * ts.size * ts.scale, 0);
              else show(it);
            }
            break;
          case 'Do': {
            if (depth > 6 || typeof ops[0] !== 'string') break;
            const xo = resolve(resolve(resolve(resources)?.XObject)?.[ops[0].slice(1)]);
            if (xo instanceof Stream && xo.dict.Subtype === '/Form') {
              const fm = resolve(xo.dict.Matrix);
              const matrix = Array.isArray(fm) && fm.length === 6 ? fm.map((x) => num(resolve(x))) : ID;
              run(latin1(decode(xo)), xo.dict.Resources ?? resources, mul(matrix, ctm), depth + 1);
            }
            break;
          }
          default:
            break;
        }
      } catch {
        // one bad operator doesn't stop the page
      }
      ops = [];
    }
  }

  for (const { page, res } of pages) {
    const parts = resolve(page.Contents);
    const list = (Array.isArray(parts) ? parts : [parts]).map((p) => resolve(p)).filter((p) => p instanceof Stream);
    let content = '';
    for (const p of list) {
      try {
        content += `${latin1(decode(p))}\n`;
      } catch {
        // an unreadable part of the page
      }
    }
    run(content, res, ID, 0);
    out.page();
  }
  return out.text();
}
