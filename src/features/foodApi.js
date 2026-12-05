/**
 * Food databases online:
 * - Open Food Facts: products sold in Portugal (search) and any barcode (lookup). No key needed.
 *   Data under the Open Database License (ODbL).
 * - USDA FoodData Central: generic foods in English (search). A shared demo key, or your own free key.
 * The parsers are pure; the fetches time out and throw when there is no connection.
 */
import { cleanCode, codeVariants } from './barcode';
import { norm } from './nutrition';

const UA = 'AlterRebirth/1.0 (personal app)';
const OFF_FIELDS = 'code,product_name,product_name_pt,brands,nutriments,serving_size,serving_quantity,serving_quantity_unit';
const IS_NATIVE = typeof navigator !== 'undefined' && navigator.product === 'ReactNative';
export const USDA_DEMO_KEY = 'DEMO_KEY';
export const USDA_SIGNUP = 'https://fdc.nal.usda.gov/api-key-signup/';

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
  return { kcal, protein: protein ?? 0, carbs: carbs ?? 0, fat: fat ?? 0, partial: protein == null || carbs == null || fat == null };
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
  };
}

const nutrient = (list, ids, unit) => {
  for (const id of ids) {
    const x = list.find((n) => n.nutrientId === id && (!unit || String(n.unitName).toUpperCase() === unit));
    if (x && num(x.value) != null) return num(x.value);
  }
  return null;
};

/** A food from a USDA FoodData Central search hit (values per 100 g), or null without calories. */
export function fromUsda(f) {
  const list = f?.foodNutrients || [];
  const kcal = nutrient(list, [1008, 2047, 2048], 'KCAL');
  if (kcal == null || !f.description) return null;
  return {
    id: `usda-${f.fdcId}`,
    name: cleanName(f.description),
    serving: '100 g',
    grams: 100,
    kcal: Math.round(kcal),
    protein: r1(nutrient(list, [1003]) ?? 0),
    carbs: r1(nutrient(list, [1005]) ?? 0),
    fat: r1(nutrient(list, [1004]) ?? 0),
    source: 'usda',
  };
}

// ---------- Portuguese searches for an English database ----------

const PHRASES = [
  ['grao de bico', 'chickpeas'],
  ['batata doce', 'sweet potato'],
  ['meio gordo', 'reduced fat'],
  ['carne picada', 'ground beef'],
  ['feijao verde', 'green beans'],
  ['feijao preto', 'black beans'],
  ['feijao encarnado', 'kidney beans'],
  ['feijao frade', 'black eyed peas'],
  ['clara de ovo', 'egg white'],
  ['claras de ovo', 'egg white'],
  ['arroz integral', 'brown rice'],
  ['frutos secos', 'nuts'],
  ['peixe espada', 'scabbardfish'],
];
const WORDS = {
  frango: 'chicken', peito: 'breast', coxa: 'thigh', asa: 'wing', peru: 'turkey', vaca: 'beef', novilho: 'beef',
  porco: 'pork', borrego: 'lamb', cabrito: 'goat', coelho: 'rabbit', carne: 'meat', bife: 'steak', hamburguer: 'hamburger',
  salsicha: 'sausage', fiambre: 'ham', presunto: 'ham', atum: 'tuna', salmao: 'salmon', bacalhau: 'cod', pescada: 'hake',
  sardinha: 'sardine', carapau: 'mackerel', cavala: 'mackerel', camarao: 'shrimp', polvo: 'octopus', lula: 'squid',
  choco: 'cuttlefish', dourada: 'sea bream', robalo: 'sea bass', peixe: 'fish', ovo: 'egg', ovos: 'eggs', leite: 'milk',
  iogurte: 'yogurt', queijo: 'cheese', manteiga: 'butter', natas: 'cream', arroz: 'rice', massa: 'pasta',
  esparguete: 'spaghetti', pao: 'bread', aveia: 'oats', batata: 'potato', batatas: 'potatoes', feijao: 'beans',
  grao: 'chickpeas', lentilhas: 'lentils', ervilhas: 'peas', milho: 'corn', brocolos: 'broccoli', cenoura: 'carrot',
  tomate: 'tomato', alface: 'lettuce', cebola: 'onion', alho: 'garlic', espinafres: 'spinach', pepino: 'cucumber',
  abobora: 'pumpkin', courgete: 'zucchini', cogumelos: 'mushrooms', pimento: 'pepper', couve: 'cabbage', maca: 'apple',
  laranja: 'orange', pera: 'pear', uva: 'grapes', uvas: 'grapes', morango: 'strawberries', morangos: 'strawberries',
  ananas: 'pineapple', manga: 'mango', abacate: 'avocado', limao: 'lemon', melancia: 'watermelon', melao: 'melon',
  pessego: 'peach', ameixa: 'plum', figo: 'fig', amendoa: 'almonds', amendoas: 'almonds', noz: 'walnuts', nozes: 'walnuts',
  amendoim: 'peanuts', amendoins: 'peanuts', caju: 'cashews', azeite: 'olive oil', oleo: 'oil', mel: 'honey',
  acucar: 'sugar', cacau: 'cocoa', cafe: 'coffee', cha: 'tea', sumo: 'juice', agua: 'water', cerveja: 'beer',
  vinho: 'wine', cozido: 'boiled', cozida: 'boiled', cozidos: 'boiled', grelhado: 'grilled', grelhada: 'grilled',
  assado: 'roasted', assada: 'roasted', frito: 'fried', frita: 'fried', fritas: 'fried', cru: 'raw', crua: 'raw',
  inteiro: 'whole', integral: 'whole wheat', magro: 'nonfat', magra: 'lean', gordo: 'whole', natural: 'plain',
  sopa: 'soup', salada: 'salad', bolacha: 'cookie', bolachas: 'cookies', bolo: 'cake', gelado: 'ice cream',
  tosta: 'toast', sandes: 'sandwich', verde: 'green', preto: 'black', branco: 'white', doce: 'sweet',
};
const STOP = new Set(['de', 'da', 'do', 'das', 'dos', 'com', 'e', 'a', 'o', 'as', 'os', 'em', 'ao', 'sem', 'para', 'no', 'na']);

/** "Peito de frango grelhado" → "breast chicken grilled": enough for an English database to match. */
export function toEnglish(query) {
  let q = ` ${norm(query).replace(/[^a-z0-9%]+/g, ' ').trim()} `;
  for (const [pt, en] of PHRASES) q = q.replace(` ${pt} `, ` ${en} `);
  return q
    .trim()
    .split(/\s+/)
    .filter((w) => w && !STOP.has(w))
    .map((w) => WORDS[w] || w)
    .join(' ');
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

const cache = new Map();
const remember = (key, value) => {
  if (cache.size > 60) cache.delete(cache.keys().next().value);
  cache.set(key, value);
  return value;
};

/**
 * A product by barcode from Open Food Facts:
 * { food } when it has nutrition facts, { incomplete } when only its name is known, { missing: true }
 * when nobody added it yet. Throws when Open Food Facts can't be reached.
 */
export async function lookupBarcode(code) {
  const variants = codeVariants(code);
  const key = `code:${variants[0]}`;
  if (cache.has(key)) return cache.get(key);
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
    if (!Array.isArray(hits)) throw new Error(`Open Food Facts answered ${status}`);
  }
  const seen = new Set();
  const foods = hits
    .map(fromOff)
    .filter((f) => f && !f.incomplete)
    .filter((f) => {
      const id = `${norm(f.name)}|${norm(f.brand || '')}`;
      if (seen.has(id)) return false;
      seen.add(id);
      return true;
    });
  return remember(key, foods);
}

/** Generic foods (per 100 g, in English) from USDA FoodData Central. Throws with `.limit` or `.badKey`. */
export async function searchUsda(query, apiKey) {
  const en = toEnglish(query);
  if (en.length < 2) return [];
  const key = `usda:${en}`;
  if (cache.has(key)) return cache.get(key);
  const { status, json } = await getJson(
    `https://api.nal.usda.gov/fdc/v1/foods/search?api_key=${encodeURIComponent(apiKey || USDA_DEMO_KEY)}&query=${encodeURIComponent(en)}&dataType=Foundation,SR%20Legacy&pageSize=8`
  );
  if (status === 429) throw Object.assign(new Error('USDA limit reached'), { limit: true });
  if (status === 401 || status === 403) throw Object.assign(new Error('USDA key refused'), { badKey: true });
  if (!Array.isArray(json?.foods)) throw new Error(`USDA answered ${status}`);
  return remember(key, json.foods.map(fromUsda).filter(Boolean));
}
