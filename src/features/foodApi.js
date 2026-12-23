/**
 * Food databases online:
 * - Open Food Facts: products sold in Portugal (search) and any barcode (lookup). No key needed.
 *   Data under the Open Database License (ODbL).
 * - Deniz Nutrition API (nutrition.denizlg24.com): Portugal's INSA food table, USDA, other national
 *   tables and branded products, searched in Portuguese, plus barcodes. No key needed (120 requests
 *   a minute). It doesn't allow browser pages (no CORS), so on web only Open Food Facts answers.
 * The parsers are pure; the fetches time out and throw when there is no connection.
 */
import { cleanCode, codeVariants } from './barcode';
import { norm } from './nutrition';

const UA = 'AlterRebirth/1.0 (personal app)';
const OFF_FIELDS = 'code,product_name,product_name_pt,brands,nutriments,serving_size,serving_quantity,serving_quantity_unit';
const IS_NATIVE = typeof navigator !== 'undefined' && navigator.product === 'ReactNative';
export const DENIZ_API = 'https://nutrition.denizlg24.com/api';

const r1 = (n) => Math.round(n * 10) / 10;
const num = (v) => {
  const n = typeof v === 'string' && v.trim() !== '' ? Number(v) : v;
  return typeof n === 'number' && Number.isFinite(n) ? n : null;
};

// ---------- Cleaning names and brands ----------

const SKIP_BRANDS = new Set(['bio', 'organic', 'biologico', 'vegan', 'sem marca', 'unknown']);
const titleCase = (s) =>
  s
    .toLowerCase()
    .split(/\s+/)
    .map((w) => (w.length > 2 ? w[0].toUpperCase() + w.slice(1) : w))
    .join(' ');

/** "xx:continente-equilibrio" or "PROZIS.COM S.A." → a short brand to show. */
export function cleanBrand(brands) {
  const list = Array.isArray(brands) ? brands : String(brands || '').split(',');
  const names = list
    .map((b) =>
      String(b)
        .replace(/^[a-z]{2}:/, '')
        .replace(/-/g, ' ')
        .replace(/\(.*?\)/g, '')
        .replace(/\.com\b/i, '')
        .trim()
        .replace(/[\s,]+(s\.\s?a\.?|sa\.?|lda\.?|s\.l\.u?\.?|gmbh|inc\.?|ltd\.?|nv|n\.v\.|b\.v\.|bv|srl|spa|s\.p\.a\.|as|oy|ag|kg|sas)$/i, '')
        .trim()
    )
    .filter((b) => b && !SKIP_BRANDS.has(norm(b)));
  let b = [...names].sort((x, y) => x.length - y.length)[0] || '';
  if (/^lay s$/i.test(b)) b = "Lay's";
  if (/^nestl[eé]\b/i.test(b)) b = 'Nestlé';
  if (/^danone\b/i.test(b)) b = 'Danone';
  if (b.length > 24) b = b.split(/\s+/).slice(0, 2).join(' ');
  if (b && (b === b.toLowerCase() || (b === b.toUpperCase() && b.length > 3))) b = titleCase(b);
  return b;
}

/** Tidy a product name: no SHOUTING, a capital first letter, not too long. */
export function cleanName(s) {
  let n = String(s || '').replace(/\s+/g, ' ').trim();
  if (!n) return '';
  if (n === n.toUpperCase() && n.length > 4) n = n[0] + n.slice(1).toLowerCase();
  n = n[0].toUpperCase() + n.slice(1);
  return n.length > 70 ? `${n.slice(0, 67).trim()}…` : n;
}

// ---------- Turning database rows into foods ----------

/** Values per 100 g of an Open Food Facts product, or null without calories. */
function per100(n = {}) {
  let kcal = num(n['energy-kcal_100g']);
  if (kcal == null && num(n.energy_100g) != null) kcal = num(n.energy_100g) / 4.184;
  if (kcal == null) return null;
  const protein = num(n.proteins_100g);
  const carbs = num(n.carbohydrates_100g);
  const fat = num(n.fat_100g);
  // Volunteers type these in, and sometimes the calories are far below what the rest gives. The kilojoules
  // can settle it; when they don't, nobody can tell which number is wrong (`odd`).
  const given = 4 * (protein ?? 0) + 4 * (carbs ?? 0) + 9 * (fat ?? 0);
  let odd = given > 40 && kcal < given * 0.5;
  const fromKj = (num(n['energy-kj_100g']) ?? 0) / 4.184;
  if (odd && Math.abs(fromKj - given) < given * 0.25) {
    kcal = fromKj;
    odd = false;
  }
  return { kcal, protein: protein ?? 0, carbs: carbs ?? 0, fat: fat ?? 0, partial: protein == null || carbs == null || fat == null, odd };
}

/**
 * A food from an Open Food Facts product. Numbers are for one serving when the label gives a
 * sensible one (not the whole pack), else for 100 g. Without calories it comes back with
 * `incomplete: true` (name and barcode only), so it can be completed from the label.
 */
export function fromOff(p) {
  if (!p) return null;
  const code = cleanCode(p.code);
  const brand = cleanBrand(p.brands);
  const name = cleanName(p.product_name_pt || p.product_name) || (brand ? `${brand} product` : '');
  const v = per100(p.nutriments);
  if (!v) return { incomplete: true, code, name, ...(brand ? { brand } : {}) };
  const q = num(p.serving_quantity);
  const unit = p.serving_quantity_unit === 'ml' || /\b(ml|cl)\b/i.test(p.serving_size || '') ? 'ml' : 'g';
  const ok = q != null && q >= 5 && q <= (unit === 'ml' ? 500 : v.kcal > 350 ? 100 : 250);
  const grams = ok ? r1(q) : 100;
  const f = grams / 100;
  return {
    id: `off-${code}`,
    code,
    name: name || `Product ${code}`,
    ...(brand ? { brand } : {}),
    serving: `${grams} ${unit}`,
    grams,
    kcal: Math.round(v.kcal * f),
    protein: r1(v.protein * f),
    carbs: r1(v.carbs * f),
    fat: r1(v.fat * f),
    source: 'off',
    ...(v.partial ? { partial: true } : {}),
    ...(v.odd ? { odd: true } : {}),
  };
}

/**
 * A food from a Deniz Nutrition API item (values per 100 g), or null when its numbers can't be
 * right: energy far below what its macros give (a few rows say 0.6 kcal for tuna) or above pure fat.
 * Rows from Portugal's INSA food table come back with `source: 'insa'`.
 */
export function fromDeniz(item) {
  if (!item?.id || !item.name) return null;
  const kcal = num(item.caloriesPerServing);
  const protein = num(item.proteinPerServing) ?? 0;
  const carbs = num(item.carbsPerServing) ?? 0;
  const fat = num(item.fatPerServing) ?? 0;
  if (kcal == null || kcal > 902) return null;
  const atwater = 4 * protein + 4 * carbs + 9 * fat;
  if (atwater > 40 && kcal < atwater * 0.5) return null;
  const raw = String(item.barcode || '');
  // GTIN-14 ("05601049132995") back to the EAN-13 printed on the pack.
  const code = /^\d{8,14}$/.test(raw) ? (raw.length === 14 && raw.startsWith('0') ? raw.slice(1) : raw) : null;
  const brand = cleanBrand(item.brand ? [item.brand] : []);
  const unit = /\bml\b/i.test(item.servingLabel || '') ? 'ml' : 'g';
  return {
    id: `dnut-${item.id}`,
    ...(code ? { code } : {}),
    name: cleanName(item.name),
    ...(brand ? { brand } : {}),
    serving: `100 ${unit}`,
    grams: 100,
    kcal: Math.round(kcal),
    protein: r1(protein),
    carbs: r1(carbs),
    fat: r1(fat),
    source: raw.startsWith('insa:') ? 'insa' : 'dnut',
  };
}

// ---------- Network ----------

async function getJson(url, ms = 9000) {
  const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), ms) : null;
  try {
    // Open Food Facts asks apps to say who they are; browsers don't let a page set this header.
    const headers = IS_NATIVE ? { 'User-Agent': UA, Accept: 'application/json' } : { Accept: 'application/json' };
    const res = await fetch(url, { headers, signal: ctrl?.signal });
    const text = await res.text();
    let json = null;
    try {
      json = JSON.parse(text);
    } catch {
      json = null;
    }
    return { status: res.status, json };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/** It answered, but not with foods. `down`: the trouble is on its side, not your internet. */
const answered = (name, status) => Object.assign(new Error(`${name} answered ${status}`), { down: status >= 500 });

const cache = new Map();
const remember = (key, value) => {
  if (cache.size > 60) cache.delete(cache.keys().next().value);
  cache.set(key, value);
  return value;
};

/** One food per name and brand, in the order they came. */
const unique = (foods) => {
  const seen = new Set();
  return foods.filter((f) => {
    const id = `${norm(f.name)}|${norm(f.brand || '')}`;
    if (seen.has(id)) return false;
    seen.add(id);
    return true;
  });
};

/**
 * A product by barcode: { food } when it has nutrition facts, { incomplete } when only its name is
 * known, { missing: true } when nobody added it yet. The Deniz Nutrition API answers first (it
 * prefers manufacturer data and fetches Open Food Facts live for codes it lacks); Open Food Facts
 * directly is the fallback, and names products that have no nutrition facts yet.
 * Throws when neither can be reached.
 */
export async function lookupBarcode(code) {
  const variants = codeVariants(code);
  const key = `code:${variants[0]}`;
  if (cache.has(key)) return cache.get(key);
  try {
    // You're holding the product: a slow answer isn't worth more than the other database's quick one.
    const { status, json } = await getJson(`${DENIZ_API}/items/barcode/${variants[0]}`, 5000);
    const food = status === 200 && json?.success ? fromDeniz(json.data) : null;
    if (food) return remember(key, { food: { ...food, code: variants[0] } });
  } catch {
    // No answer (or a web page, which it doesn't allow): ask Open Food Facts.
  }
  for (const c of variants) {
    const { status, json } = await getJson(`https://world.openfoodfacts.org/api/v2/product/${c}.json?fields=${OFF_FIELDS}&lc=pt&cc=pt`);
    if (json?.status === 1 && json.product) {
      const food = fromOff({ ...json.product, code: c });
      return remember(key, food.incomplete ? { incomplete: food } : { food });
    }
    if (status >= 500 || (!json && status !== 404)) throw new Error(`Open Food Facts answered ${status}`);
  }
  return remember(key, { missing: true });
}

/** Characters with a meaning in the search syntax, which a food name never needs. */
const plain = (q) => q.replace(/[+\-&|!(){}[\]^"~*?:\\/]/g, ' ').replace(/\s+/g, ' ').trim();

/** Products sold in Portugal whose name or brand matches, from Open Food Facts. */
export async function searchOff(query) {
  const q = plain(query);
  if (q.length < 2) return [];
  const key = `off:${norm(q)}`;
  if (cache.has(key)) return cache.get(key);
  let { status, json } = await getJson(
    `https://search.openfoodfacts.org/search?q=${encodeURIComponent(`${q} countries:"en:portugal"`)}&langs=pt&page_size=25&fields=${OFF_FIELDS}`
  );
  let hits = json?.hits;
  if (!Array.isArray(hits)) {
    // The classic search on the Portuguese site, when the new one is down.
    ({ status, json } = await getJson(
      `https://pt.openfoodfacts.org/cgi/search.pl?search_terms=${encodeURIComponent(q)}&search_simple=1&action=process&json=1&page_size=25&fields=${OFF_FIELDS}`
    ));
    hits = json?.products;
    if (!Array.isArray(hits)) throw answered('Open Food Facts', status);
  }
  return remember(key, unique(hits.map(fromOff).filter((f) => f && !f.incomplete)));
}

/**
 * Foods (per 100 g) from the Deniz Nutrition API, searched in Portuguese: the INSA table's typical
 * Portuguese foods and dishes, other national tables and branded products. Throws with `.limit`
 * after too many searches in a minute.
 */
export async function searchDeniz(query) {
  const q = plain(query);
  if (q.length < 2) return [];
  const key = `dnut:${norm(q)}`;
  if (cache.has(key)) return cache.get(key);
  const { status, json } = await getJson(`${DENIZ_API}/items/search?q=${encodeURIComponent(q)}&lang=portuguese&limit=40&minScore=0.1`);
  if (status === 429) throw Object.assign(new Error('Too many searches'), { limit: true });
  if (!json?.success || !Array.isArray(json.data)) throw answered('Nutrition API', status);
  return remember(key, unique(json.data.map(fromDeniz).filter(Boolean)).slice(0, 25));
}
