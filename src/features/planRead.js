/**
 * Reads the loose ways an AI writes a plan (pure logic): "8 weeks" for days, "-300 kcal" for a number, "corte" for a cut.
 * Everything here gives null when it can't tell, so planImport.js can say so instead of guessing.
 */
import { dayKey, daysBetween } from './dates';

const plain = (s) =>
  String(s ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

/** The fields of an object by their bare names: "Duration (weeks)" is durationweeks. */
function fieldsOf(o) {
  const out = new Map();
  for (const [k, v] of Object.entries(o)) {
    const key = plain(k).replace(/[^a-z]/g, '');
    if (v != null && !out.has(key)) out.set(key, v);
  }
  return out;
}

const firstOf = (fields, names) => names.map((n) => fields.get(n)).find((v) => v != null);

// ---------- Numbers ----------

const NUMBER = String.raw`[+-]?\d+(?:\.\d+)?`;
const RANGE = new RegExp(`(${NUMBER})\\s*(?:to|a|ate|and|e|-|~)\\s*(${NUMBER})`);

/** The number in "82 kg", "2,2 g/kg" or [2, 2.4]; the middle of a range. Null without one. */
export function numIn(v) {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (Array.isArray(v)) {
    const all = v.map(numIn);
    return all.length && all.every((n) => n != null) ? all.reduce((a, b) => a + b, 0) / all.length : null;
  }
  if (typeof v !== 'string') return null;
  const t = plain(v).replace(/(\d),(?=\d)/g, '$1.');
  const range = RANGE.exec(t);
  if (range) return (Number(range[1]) + Number(range[2])) / 2;
  const one = new RegExp(NUMBER).exec(t);
  return one ? Number(one[0]) : null;
}

/** numIn for calories and money, where "1.900" and "1,900" are both one thousand nine hundred. */
export const bigNumIn = (v) => numIn(typeof v === 'string' ? v.replace(/(\d)[.,\s](?=\d{3}(?!\d))/g, '$1') : v);

// ---------- A phase ----------

// The first of these words says what the phase is: "cut (keep muscle)" is a cut, "reverse diet" isn't.
const WORDS = [
  ['maintain', /maint|manuten|manter|mantenim|recomp|reverse|reversa|deload|refeed|diet break|break|hold|bridge|transition|transicao|consolida|pausa|descans|\brest/],
  ['build', /bulk|build|gain|surplus|superavit|muscle|musculo|massa|volume|hipertrof|hypertroph|ganh/],
  ['cut', /\bcut|\bcort|loss|\blose|losing|deficit|shred|lean(?:ing)? out|definic|\bsec(?:a|ar|agem)\b|emagrec|perd|\bdiet|\bdieta/],
];

function typeIn(text) {
  let t = plain(text);
  // What it comes after, and what is in brackets, isn't what it is.
  const bare = t.replace(/\([^)]*\)/g, ' ').replace(/\b(?:post|after|pos|apos|depois d[oea]|pre|before|antes d[oea])[\s-]+(?:o\s+|a\s+|the\s+)?\w+/g, ' ');
  if (WORDS.some(([, re]) => re.test(bare))) t = bare;
  let best = null;
  for (const [type, re] of WORDS) {
    const at = t.search(re);
    if (at >= 0 && (!best || at < best.at)) best = { type, at };
  }
  return best?.type ?? null;
}

const UNITS = [
  [/^(?:days?|dias?|d)$/, 1],
  [/^(?:weeks?|semanas?|wks?|w)$/, 7],
  [/^(?:months?|mes(?:es)?|mo)$/, 30.4],
];
const unitOf = (word) => UNITS.find(([re]) => re.test(word))?.[1] ?? null;

/** Days in 84, "8 weeks" or "2 months and 1 week". A number alone counts in `unit`, and says nothing without one. */
function daysIn(v, unit) {
  if (typeof v === 'number') return unit ? v * unit : null;
  if (typeof v !== 'string') return null;
  const t = plain(v).replace(/(\d),(?=\d)/g, '$1.');
  let days = 0;
  for (const [, n, word] of t.matchAll(/(\d+(?:\.\d+)?)[\s-]*([a-z]+)/g)) days += Number(n) * (unitOf(word) ?? 0);
  if (days) return days;
  return unit && /^\s*[+-]?\d+(?:\.\d+)?\s*$/.test(t) ? Number(t) * unit : null;
}

const LENGTH_KEY = /^(?:total|num|number|numberof|no|length|duration|duracao)?(?:in|em)?(days?|dias?|weeks?|semanas?|months?|mes|meses)$/;
const FROM = ['start', 'startdate', 'from', 'begin', 'begins', 'inicio', 'de'];
const TO = ['end', 'enddate', 'to', 'until', 'ends', 'fim', 'ate'];

function lengthIn(fields, next) {
  for (const [key, v] of fields) {
    const unit = LENGTH_KEY.exec(key)?.[1];
    const days = unit ? daysIn(v, unitOf(unit)) : null;
    if (days != null) return days;
  }
  // "duration": 84 can only be days; 8 could be anything.
  const span = firstOf(fields, ['duration', 'length', 'duracao', 'lasts', 'time', 'period', 'tempo']);
  const days = daysIn(span, typeof span === 'number' && span >= 28 ? 1 : null);
  if (days != null) return days;
  const from = dateOf(firstOf(fields, FROM));
  if (!from) return null;
  const then = next ? dateOf(firstOf(next, FROM)) : null;
  if (then && then > from) return daysBetween(from, then);
  const to = dateOf(firstOf(fields, TO));
  return to && to > from ? daysBetween(from, to) + 1 : null;
}

const KCAL_KEY = /kcal|calor|energy|energia|deficit|surplus|superavit/;
const NOT_KCAL = /protein|carb|fat|gord|hidrat|maintenance|manuten/;

/** What a phase says about calories: { value, total (a whole day, not a change) }, or null. */
function kcalOf(fields, maintenance) {
  const keys = [...fields.keys()].filter((k) => KCAL_KEY.test(k) && !NOT_KCAL.test(k));
  // "kcal" is the name in the prompt; the others are guesses of the AI.
  for (const key of keys.sort((a, b) => (b === 'kcal') - (a === 'kcal'))) {
    const said = fields.get(key);
    let value = bigNumIn(said);
    if (value == null) continue;
    if (typeof said === 'string' && said.includes('%')) value = (maintenance * value) / 100;
    else if (value && Math.abs(value) < 1) value *= maintenance;
    else if (value >= 1000) return { value, total: true };
    if (/deficit/.test(key) || /deficit|below|abaixo/.test(plain(said))) value = -Math.abs(value);
    return { value, total: false };
  }
  return null;
}

/** A weekly change as [low, high]: from two numbers, "-0.6 to -0.3", { low, high } or one number. Null without one. */
function rateOf(v) {
  const list = Array.isArray(v) ? v : v && typeof v === 'object' ? Object.values(v) : null;
  let nums;
  if (list) nums = list.map(numIn);
  else if (typeof v === 'string') {
    const t = plain(v).replace(/(\d),(?=\d)/g, '$1.');
    const range = RANGE.exec(t);
    nums = range ? [Number(range[1]), Number(range[2])] : [numIn(v)];
  } else nums = [numIn(v)];
  nums = nums.filter((n) => n != null);
  if (!nums.length) return null;
  if (nums.length === 1) return [nums[0] - 0.1, nums[0] + 0.1];
  return [Math.min(...nums), Math.max(...nums)];
}

/**
 * A phase as it was written: { type, days, kcal: { value, total }, protein, rate, start }, each null when it can't be told.
 * `next` is the phase after it, whose start says how long this one is when only dates were given.
 */
export function readPhase(p, next, maintenance) {
  const fields = fieldsOf(p);
  const following = next && typeof next === 'object' ? fieldsOf(next) : null;
  const type = ['type', 'tipo', 'phase', 'fase', 'kind', 'goal', 'objetivo', 'name', 'nome', 'label'].map((k) => typeIn(fields.get(k))).find(Boolean) ?? null;
  return {
    type,
    days: lengthIn(fields, following),
    kcal: kcalOf(fields, maintenance),
    protein: numIn(firstOf(fields, ['protein', 'proteinperkg', 'proteingperkg', 'proteina', 'proteing', 'proteingrams'])),
    rate: rateOf(firstOf(fields, ['rate', 'weeklychange', 'weekly', 'weeklyrate', 'ratekgperweek', 'kgperweek', 'ritmo'])),
    start: dateOf(firstOf(fields, FROM)),
  };
}

// ---------- A body ----------

/** Centimetres from 178, "1.78 m", 5'11" or 70 inches. */
export function heightIn(v) {
  const feet = typeof v === 'string' ? /(\d)\s*(?:'|ft|feet)\s*(\d{1,2})?/.exec(v) : null;
  const n = feet ? Number(feet[1]) * 12 + Number(feet[2] || 0) : numIn(v);
  if (!(n > 0)) return null;
  return n < 3 ? n * 100 : n < 100 ? n * 2.54 : n;
}

// ---------- Dates ----------

const MONTHS = [/^jan/, /^fe[bv]/, /^mar/, /^a[pb]r/, /^ma[yi]/, /^jun/, /^jul/, /^a[ug]g?o?/, /^se[pt]/, /^o[cu]t/, /^nov/, /^de[cz]/];
const monthOf = (word) => MONTHS.findIndex((re) => re.test(word)) + 1;

/** Day and month of a date in numbers that could be read both ways, like 01/04/2027. */
export const isTwoWay = (s) => {
  const x = /^\s*(\d{1,2})[-/.](\d{1,2})[-/.]\d{4}\s*$/.exec(String(s ?? ''));
  return !!x && x[1] !== x[2] && Number(x[1]) <= 12 && Number(x[2]) <= 12;
};

/** A date as YYYY-MM-DD from the ways an AI might write it, or null. In numbers alone the day comes first, as in Europe. */
export function dateOf(s) {
  const t = plain(s).trim();
  let y;
  let m;
  let d;
  let x = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/.exec(t);
  if (x) [, y, m, d] = x.map(Number);
  else if ((x = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/.exec(t))) [, d, m, y] = x.map(Number);
  else if ((x = /(\d{1,2})(?:st|nd|rd|th|o)?\s+(?:of\s+|de\s+)?([a-z]{3,})\.?,?\s+(?:de\s+)?(\d{4})/.exec(t))) [d, m, y] = [Number(x[1]), monthOf(x[2]), Number(x[3])];
  else if ((x = /([a-z]{3,})\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})/.exec(t))) [m, d, y] = [monthOf(x[1]), Number(x[2]), Number(x[3])];
  else return null;
  if (m > 12 && d <= 12) [m, d] = [d, m];
  const date = new Date(y, m - 1, d);
  if (date.getFullYear() !== y || date.getMonth() !== m - 1 || date.getDate() !== d) return null;
  return dayKey(date);
}
