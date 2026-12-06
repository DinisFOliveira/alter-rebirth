/**
 * Your own plan, made with an AI (Settings → Your plan): the prompt you send it, and reading the
 * plan code it gives back, from the PDF's text or pasted, checked and made safe before the app uses it.
 *
 * The code is JSON:
 *   { app: 'alter-rebirth-plan', version: 1, name, start: 'YYYY-MM-DD',
 *     phases: [{ type: 'build' | 'cut' | 'maintain', days, kcal (vs maintenance), protein (g/kg),
 *                rate: [low, high] (kg/week) }],
 *     body: { sex, age, heightCm, weightKg, fatPct, goalFatPct, maintenance },
 *     training: { daysPerWeek, split: 'upper-lower' | 'full-body' | 'ppl' },
 *     habits: [{ name, core, weekly }], quits: [name] }
 * Anything missing gets a sensible value, anything unsafe is brought back into range, and every
 * change is listed in `warnings` so you see it before applying the plan.
 */
import { addDays, dayKey, daysBetween, parseDay } from './dates';
import { HABIT_GROUPS, PLAN_HABITS, nameKey } from './habitPresets';
import { TRAINING_SPLITS } from './training';

export const PLAN_APP = 'alter-rebirth-plan';
const EXAMPLE_NOTE = 'Example of the code (fill it in with my plan):';
export const MAX_PLAN_DAYS = 1100;

/** The phone's language, like "pt-PT", or null. */
function deviceLocale() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().locale || null;
  } catch {
    return null;
  }
}

/** The prompt to send an AI: it interviews you, then makes the PDF with the plan code. */
export const planPrompt = (today = dayKey(), locale = deviceLocale()) => `I want a personal plan for the app Alter Rebirth (habits, training and nutrition). Interview me first, then make my plan as a PDF the app can read. Today is ${today}.

HOW TO INTERVIEW ME
- Speak my language${locale ? ` (my phone is set to ${locale})` : ''}, or the one I answer in.
- Ask one or two short questions at a time and wait for my answers.
- If I don't know a number (body fat, maintenance calories), estimate it from what I tell you and say so.
- Find out:
  1. My goal and why: lose fat, build muscle, both, or a date or event to be ready for.
  2. How long the plan should be (2 weeks to 2 years) and the day it starts.
  3. Sex, age, height, weight, and body fat % if I know it.
  4. How active I am outside training.
  5. Training: days a week I can train, my experience, gym or home.
  6. Daily habits I want, and the 2 to 5 that make a day "perfect" (my core habits).
  7. Anything I want to quit (for example smoking, porn, sugar, endless scrolling).
- Then show me a short summary and ask if I want changes. Make the PDF only when I say it's good.

PLAN RULES
- The plan is phases in order. Each phase is "build" (eat above maintenance to gain muscle), "cut" (below maintenance to lose fat) or "maintain". Each lasts at least 14 days. Types can repeat (cut, maintain, cut...).
- Daily calories compared with maintenance: build +200 to +500, cut -300 to -700, maintain 0.
- Never below 1500 kcal a day for men or 1200 for women, and never losing more than 1% of body weight a week.
- Protein 1.6 to 2.4 g per kg of body weight a day, at the top of the range in a cut.
- Weekly weight change aim, as a range in kg: build about +0.2 to +0.5, cut about -0.3 to -0.8, maintain -0.1 to +0.1.
- Training split: "upper-lower" (best for 4 days), "full-body" (2 or 3 days) or "ppl" for push/pull/legs (5 or 6 days).
- For these habits use exactly these names, because the app ticks them by itself: "${PLAN_HABITS.weighIn}", "${PLAN_HABITS.logFood}", "${PLAN_HABITS.protein}", "${PLAN_HABITS.gym}".
- If I mention a medical condition, an eating disorder, pregnancy, or I'm under 18: tell me to see a doctor first and keep the plan at maintenance.

THE PDF
Make a PDF named "My Alter plan" with:
1. My goal and my numbers, in a few lines.
2. Each phase with its dates, daily calories, protein and weekly weight change.
3. The training plan and a few tips.
4. My habits (core ones marked) and what I'm quitting.
5. Last, a section "App code" with the code below, filled in for my plan. Use a monospace font small enough that no line wraps, one item per line, plain JSON with no comments.

${EXAMPLE_NOTE}
{
  "app": "${PLAN_APP}",
  "version": 1,
  "name": "Lean by summer",
  "start": "2027-01-04",
  "phases": [
    {"type": "cut", "days": 84, "kcal": -450, "protein": 2.2, "rate": [-0.6, -0.3]},
    {"type": "maintain", "days": 28, "kcal": 0, "protein": 2.0, "rate": [-0.1, 0.1]}
  ],
  "body": {"sex": "male", "age": 24, "heightCm": 178, "weightKg": 82, "fatPct": 20, "goalFatPct": 14, "maintenance": 2650},
  "training": {"daysPerWeek": 4, "split": "upper-lower"},
  "habits": [
    {"name": "${PLAN_HABITS.logFood}", "core": true},
    {"name": "Read 20 min", "core": false}
  ],
  "quits": ["Smoking"]
}

About the code:
- "start" is the first day, as YYYY-MM-DD. The "days" of all phases added up is the plan's length.
- "kcal" is calories a day compared with maintenance (negative in a cut), not the total.
- "rate" is the weekly weight change in kg, low then high.
- "maintenance" is my maintenance calories a day (your estimate if I don't know).
- Habit and quit names in English and short. "core": true marks the 2 to 5 core habits. Add "weekly": true for a habit done once a week.

After the PDF, also put the same code in the chat in a code block, so I can copy it. If you can't make files, give me the whole plan in the chat with the code in a code block.

End with: "Open Alter Rebirth, go to Settings > Your plan, and import this PDF (or paste the code)."

Start with your first question.`;

// ---------- Finding the code in text ----------

/** Typographic quotes, dashes and invisible spaces (from PDFs and chat apps) back to plain JSON. */
const cleanText = (t) =>
  t
    .replace(/[“”„‟″‶＂]/g, '"')
    .replace(/[‘’‚‛′]/g, "'")
    .replace(/[−‒–—﹣－]/g, '-')
    .replace(/[  -   　]/g, ' ')
    .replace(/[​-‍⁠﻿]/g, '')
    .replace(/\r\n?/g, '\n');

const BAD_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

/**
 * Lenient JSON: also takes trailing commas, // comments, unquoted keys, a + before numbers and
 * line breaks inside strings (a wrapped line in a PDF). Returns { value } or { error: position }.
 */
function looseJson(src) {
  let i = 0;
  const n = src.length;
  const fail = () => {
    throw { pos: i };
  };
  const ws = () => {
    for (;;) {
      while (i < n && /\s/.test(src[i])) i += 1;
      if (src[i] === '/' && src[i + 1] === '/') {
        while (i < n && src[i] !== '\n') i += 1;
      } else return;
    }
  };
  const str = () => {
    i += 1;
    let s = '';
    while (i < n && src[i] !== '"') {
      const ch = src[i];
      if (ch === '\\') {
        const e = src[i + 1];
        if (e === 'u' && /^[0-9a-fA-F]{4}$/.test(src.substr(i + 2, 4))) {
          s += String.fromCharCode(parseInt(src.substr(i + 2, 4), 16));
          i += 6;
        } else {
          s += e === 'n' || e === 't' || e === 'r' ? ' ' : (e ?? '');
          i += 2;
        }
        continue;
      }
      s += ch === '\n' || ch === '\t' ? ' ' : ch;
      i += 1;
    }
    if (i >= n) fail();
    i += 1;
    return s.replace(/\s+/g, ' ').trim();
  };
  const number = () => {
    const m = /^[+-]?(\d+(\.\d+)?|\.\d+)([eE][+-]?\d+)?/.exec(src.slice(i, i + 40));
    if (!m) fail();
    i += m[0].length;
    return Number(m[0].replace(/^\+/, ''));
  };
  const value = (depth) => {
    if (depth > 20) fail();
    ws();
    const ch = src[i];
    if (ch === '{') {
      i += 1;
      const o = {};
      for (;;) {
        ws();
        if (src[i] === '}') {
          i += 1;
          return o;
        }
        let key;
        if (src[i] === '"') key = str();
        else {
          const m = /^[A-Za-z_][\w-]*/.exec(src.slice(i, i + 40));
          if (!m) fail();
          key = m[0];
          i += key.length;
        }
        ws();
        if (src[i] !== ':') fail();
        i += 1;
        const v = value(depth + 1);
        if (!BAD_KEYS.has(key)) o[key] = v;
        ws();
        if (src[i] === ',') i += 1;
        else if (src[i] !== '}') fail();
      }
    }
    if (ch === '[') {
      i += 1;
      const a = [];
      for (;;) {
        ws();
        if (src[i] === ']') {
          i += 1;
          return a;
        }
        a.push(value(depth + 1));
        ws();
        if (src[i] === ',') i += 1;
        else if (src[i] !== ']') fail();
      }
    }
    if (ch === '"') return str();
    if (ch === '-' || ch === '+' || ch === '.' || (ch >= '0' && ch <= '9')) return number();
    for (const [w, v] of [
      ['true', true],
      ['false', false],
      ['null', null],
    ]) {
      if (src.startsWith(w, i)) {
        i += w.length;
        return v;
      }
    }
    return fail();
  };
  try {
    return { value: value(0) };
  } catch (e) {
    if (e && typeof e.pos === 'number') return { error: e.pos };
    throw e;
  }
}

/** A line with no JSON in it: a page number, a header or footer printed in the middle of the code. */
const isJunkLine = (line) => line.trim() !== '' && !/["{}[\]]/.test(line);

/** Parses the object starting at `start`, dropping stray header/footer lines that break it. */
function parseAt(text, start) {
  let lines = text.slice(start).split('\n');
  for (let tries = 0; tries < 30; tries += 1) {
    const src = lines.join('\n');
    const r = looseJson(src);
    if (!r.error) return r.value;
    const at = src.slice(0, r.error).split('\n').length - 1;
    const junk = [at, at - 1, at - 2].find((k) => k > 0 && k < lines.length && isJunkLine(lines[k]));
    if (junk === undefined) return null;
    lines = lines.filter((_, k) => k !== junk);
  }
  return null;
}

const isPlanObject = (o) => !!o && typeof o === 'object' && !Array.isArray(o) && (Array.isArray(o.phases) || o.app === PLAN_APP);

/** The plan code (as an object) somewhere in a text, or null. */
export function findPlanCode(raw) {
  const text = cleanText(String(raw || ''));
  const marker = text.search(/alter[\s-]*rebirth[\s-]*plan/i);
  const starts = [];
  if (marker >= 0) {
    for (let i = marker; i >= 0 && starts.length < 40; i -= 1) if (text[i] === '{') starts.push(i);
  }
  for (let i = 0; i < text.length && starts.length < 80; i += 1) if (text[i] === '{' && !starts.includes(i)) starts.push(i);
  for (const s of starts) {
    const o = parseAt(text, s);
    if (isPlanObject(o)) return o;
  }
  return null;
}

// ---------- Checking the plan ----------

const num = (v) => {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string' && /^\s*[+-]?\d+([.,]\d+)?\s*$/.test(v)) return Number(v.replace(',', '.'));
  return null;
};
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const round = (v, step = 1) => Number((Math.round(v / step) * step).toFixed(6));
const r2 = (v) => Math.round(v * 100) / 100;
const shift = (key, n) => dayKey(addDays(parseDay(key), n));
const short = (s, max) => String(s).replace(/\s+/g, ' ').trim().slice(0, max);

function phaseType(t) {
  const k = String(t || '').toLowerCase();
  if (/bulk|build|gain|surplus|muscle/.test(k)) return 'build';
  if (/cut|loss|lose|deficit|shred|diet(?! break)/.test(k)) return 'cut';
  if (/maint|recomp|break|hold|reverse/.test(k)) return 'maintain';
  return null;
}

function sexOf(s) {
  const k = String(s || '').toLowerCase().trim();
  if (/^(m|male|man|masculino|homem|boy)$/.test(k)) return 'male';
  if (/^(f|female|woman|feminino|mulher|girl)$/.test(k)) return 'female';
  return null;
}

function splitOf(s) {
  const k = String(s || '').toLowerCase();
  if (/push|ppl/.test(k)) return 'ppl';
  if (/full/.test(k)) return 'full-body';
  if (/upper|lower|u\/l/.test(k)) return 'upper-lower';
  return null;
}

/** A start date as YYYY-MM-DD from the formats an AI might use, or null. */
function dateOf(s) {
  const t = String(s || '').trim();
  let y;
  let m;
  let d;
  let x = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/.exec(t);
  if (x) [, y, m, d] = x.map(Number);
  else if ((x = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/.exec(t))) [, d, m, y] = x.map(Number);
  else return null;
  if (m > 12 && d <= 12) [m, d] = [d, m];
  const date = new Date(y, m - 1, d);
  if (date.getFullYear() !== y || date.getMonth() !== m - 1 || date.getDate() !== d) return null;
  return dayKey(date);
}

// Habits the app ticks itself, under the names people (and AIs) tend to give them.
const AUTO_NAMES = [
  [/weigh/i, PLAN_HABITS.weighIn],
  [/(log|track|count).*(food|meal|calorie|kcal|macro)|food (log|diary)/i, PLAN_HABITS.logFood],
  [/(hit|reach|eat).*protein|protein (goal|target)/i, PLAN_HABITS.protein],
  [/^(go to the )?gym\b|^(work ?out|lift|train)\b/i, PLAN_HABITS.gym],
];

const PRESETS = new Map();
for (const g of HABIT_GROUPS) for (const h of g.habits) PRESETS.set(nameKey(h[0]), h);

const EMOJI_HINTS = [
  [/water|drink|hydrat/, '💧'],
  [/read|book/, '📖'],
  [/walk|steps/, '🚶'],
  [/run|jog|cardio|bike|cycl|swim/, '🏃'],
  [/sleep|bed/, '😴'],
  [/meditat|mindful|breath/, '🧘'],
  [/stretch|mobility|yoga/, '🤸'],
  [/journal|diary|write/, '📓'],
  [/gym|lift|train|workout/, '🏋️'],
  [/protein/, '🥩'],
  [/veg|fruit|salad/, '🥦'],
  [/food|meal|eat|calor|cook/, '🍽️'],
  [/creatine|supplement|vitamin|omega/, '💊'],
  [/study|learn|course|language|class/, '📚'],
  [/phone|screen|social media|scroll/, '📵'],
  [/clean|tidy/, '🧹'],
  [/sun|outside|nature/, '☀️'],
  [/cold/, '🥶'],
  [/shower/, '🚿'],
  [/teeth|floss/, '🪥'],
  [/skin/, '🧴'],
  [/pray|gratitude|grateful/, '🙏'],
  [/code|program/, '💻'],
  [/money|budget|save|spend/, '💰'],
  [/music|guitar|piano|sing/, '🎸'],
  [/plan|priorit|todo|to-do/, '📋'],
];
const STAT_HINTS = [
  [/gym|lift|train|workout|run|walk|steps|water|sleep|protein|food|meal|eat|stretch|yoga|mobility|veg|fruit|creatine|vitamin|cardio|swim|bike|teeth|floss|shower/, 'body'],
  [/read|book|study|learn|language|course|code|program|write|plan/, 'mind'],
  [/meditat|pray|gratitude|journal|breath|outside|sun|nature|kind|friend|family/, 'spirit'],
];
const hint = (list, name, fallback) => (list.find(([re]) => re.test(name.toLowerCase())) || [null, fallback])[1];

const DEFAULT_KCAL = { build: 300, cut: -500, maintain: 0 };
const KCAL_RANGE = { build: [0, 800], cut: [-1000, 0], maintain: [-250, 250] };
const DEFAULT_PROTEIN = { build: 2.0, cut: 2.2, maintain: 1.8 };
const MIN_KCAL = { male: 1500, female: 1200 };
const LABEL = { build: 'Build', cut: 'Cut', maintain: 'Maintain' };

/** The weekly weight change a calorie change leads to, as a range in kg/week. */
function rateFor(type, kcal) {
  if (type === 'maintain') return [-0.1, 0.1];
  const mid = (kcal * 7) / 7700;
  const lo = round(mid - 0.1, 0.05);
  const hi = round(mid + 0.1, 0.05);
  return type === 'cut' ? [r2(Math.min(lo, -0.15)), r2(Math.min(hi, -0.05))] : [r2(Math.max(lo, 0.05)), r2(Math.max(hi, 0.15))];
}

/** Activity factor from training days, for the maintenance estimate. */
export const activityForDays = (days) => (days == null ? 1.55 : days <= 0 ? 1.2 : days <= 2 ? 1.375 : days <= 5 ? 1.55 : 1.725);

/**
 * Checks a plan code and returns { plan, warnings } or { error }. `current` is the plan in use: its
 * numbers fill what the code leaves out.
 */
export function checkPlan(code, { today = dayKey(), current = {} } = {}) {
  if (!isPlanObject(code)) return { error: "This isn't an Alter Rebirth plan code." };
  if (code.name === 'Lean by summer' && code.start === '2027-01-04') {
    return { error: 'This is the example from the prompt, not your plan. Ask the AI to fill the code in with your plan.' };
  }
  const warnings = [];
  const warn = (t) => warnings.push(t);

  // Body
  const b = code.body && typeof code.body === 'object' ? code.body : {};
  const sex = sexOf(b.sex) ?? sexOf(current.sex);
  let age = num(b.age);
  if (age != null) age = Math.round(clamp(age, 13, 99));
  let heightCm = num(b.heightCm ?? b.height);
  if (heightCm != null) {
    if (heightCm < 3) heightCm *= 100;
    else if (heightCm < 100) heightCm *= 2.54;
    heightCm = Math.round(clamp(heightCm, 120, 230));
  }
  let weightKg = num(b.weightKg ?? b.weight);
  // Pounds: over 250, or a weight that would mean a BMI over 50 at this height.
  const hM = (heightCm ?? current.heightCm ?? 170) / 100;
  if (weightKg != null && weightKg <= 660 && (weightKg > 250 || (weightKg > 140 && weightKg / (hM * hM) > 50))) {
    weightKg /= 2.2046;
    warn(`The weight looked like pounds: read it as ${weightKg.toFixed(1)} kg.`);
  }
  if (weightKg != null) weightKg = round(clamp(weightKg, 30, 250), 0.1);
  let fatPct = num(b.fatPct ?? b.bodyFat);
  if (fatPct != null) fatPct = round(clamp(fatPct <= 1 ? fatPct * 100 : fatPct, 3, 60), 0.1);
  let goalFatPct = num(b.goalFatPct ?? b.targetFatPct);
  if (goalFatPct != null) goalFatPct = round(clamp(goalFatPct <= 1 ? goalFatPct * 100 : goalFatPct, 3, 40), 0.1);
  for (const [v, label, kept, unit] of [
    [weightKg, 'Weight', current.startWeight, 'kg'],
    [heightCm, 'Height', current.heightCm, 'cm'],
    [age, 'Age', current.age, 'years'],
  ]) {
    if (v == null && kept != null) warn(`${label} wasn't in the code: kept ${kept} ${unit}.`);
  }
  const W = weightKg ?? current.startWeight ?? 70;
  const H = heightCm ?? current.heightCm ?? 170;
  const A = age ?? current.age ?? 30;

  // Training
  const t = code.training && typeof code.training === 'object' ? code.training : {};
  let daysPerWeek = num(t.daysPerWeek ?? t.days ?? t.sessionsPerWeek);
  if (daysPerWeek != null) daysPerWeek = Math.round(clamp(daysPerWeek, 0, 7));
  const split = splitOf(t.split) ?? (daysPerWeek == null || daysPerWeek === 4 ? 'upper-lower' : daysPerWeek <= 3 ? 'full-body' : 'ppl');
  if (daysPerWeek == null) daysPerWeek = TRAINING_SPLITS[split].days;
  const activityFactor = activityForDays(daysPerWeek);

  let maintenance = num(b.maintenance ?? b.maintenanceKcal ?? b.tdee);
  let maintenanceEstimated = false;
  if (maintenance == null || maintenance < 1200 || maintenance > 5000) {
    const basal = 10 * W + 6.25 * H - 5 * A + (sex === 'female' ? -161 : 5);
    maintenance = basal * activityFactor;
    maintenanceEstimated = true;
    warn(`Maintenance wasn't in the code: estimated at ${round(maintenance, 10)} kcal from your numbers.`);
  }
  maintenance = round(maintenance, 10);

  // Phases
  const phases = [];
  const raw = Array.isArray(code.phases) ? code.phases : [];
  raw.slice(0, 12).forEach((p, k) => {
    const n = `Phase ${k + 1}`;
    if (!p || typeof p !== 'object') return;
    const type = phaseType(p.type ?? p.name ?? p.phase);
    if (!type) {
      warn(`${n} has an unknown type ("${short(p.type ?? '', 20)}"): left out.`);
      return;
    }
    let days = num(p.days);
    if (days == null && num(p.weeks) != null) days = num(p.weeks) * 7;
    if (days == null && num(p.months) != null) days = num(p.months) * 30.4;
    if (days == null) {
      warn(`${n} (${LABEL[type]}) has no length: left out.`);
      return;
    }
    if (days < 7 || days > 400) warn(`${n}: ${Math.round(days)} days is out of range, set to ${Math.round(clamp(days, 7, 400))}.`);
    days = Math.round(clamp(days, 7, 400));

    let kcal = num(p.kcal ?? p.calories ?? p.kcalChange);
    if (kcal != null && kcal >= 1000) {
      // A total, not a change: compare it with maintenance.
      kcal -= maintenance;
    }
    const [kLo, kHi] = KCAL_RANGE[type];
    if (kcal == null) kcal = DEFAULT_KCAL[type];
    else if (kcal < kLo || kcal > kHi) {
      const fixed = clamp(kcal, kLo, kHi);
      warn(`${n} (${LABEL[type]}): ${kcal > 0 ? '+' : ''}${Math.round(kcal)} kcal is out of range for a ${LABEL[type].toLowerCase()}, set to ${fixed > 0 ? '+' : ''}${fixed}.`);
      kcal = fixed;
    }
    const floor = MIN_KCAL[sex] ?? MIN_KCAL.female;
    if (maintenance + kcal < floor) {
      const fixed = Math.min(0, floor - maintenance);
      warn(`${n}: raised to ${floor} kcal a day, the safe minimum.`);
      kcal = fixed;
    }
    kcal = round(kcal, 10);

    let protein = num(p.protein ?? p.proteinPerKg);
    if (protein != null && protein > 4) protein /= W; // grams a day, not per kg
    protein = protein == null ? DEFAULT_PROTEIN[type] : round(clamp(protein, 1.2, 3), 0.1);

    let rate = p.rate ?? p.weeklyChange ?? p.weekly;
    if (!Array.isArray(rate)) rate = num(rate) != null ? [num(rate)] : [];
    rate = rate.map(num).filter((v) => v != null);
    if (rate.length === 1) rate = [rate[0] - 0.1, rate[0] + 0.1];
    if (rate.length >= 2) {
      rate = [clamp(Math.min(rate[0], rate[1]), -1.5, 1), clamp(Math.max(rate[0], rate[1]), -1.5, 1)].map(r2);
      const fits = type === 'build' ? rate[1] > 0 && rate[0] >= -0.05 : type === 'cut' ? rate[0] < 0 && rate[1] <= 0.05 : rate[0] <= 0 && rate[1] >= 0;
      if (!fits) rate = null;
    } else rate = null;
    if (!rate) rate = rateFor(type, kcal);
    if (type === 'cut' && rate[0] < -0.01 * W) {
      rate = [r2(-0.01 * W), r2(Math.max(rate[1], -0.01 * W + 0.15))];
      warn(`${n}: losing faster than 1% of your weight a week isn't safe, the aim was eased.`);
    }
    phases.push({ type, days, kcal, protein, rate });
  });
  if (!phases.length) return { error: 'The plan code has no phases the app can use.' };
  if (raw.length > 12) warn('Only the first 12 phases were kept.');
  const totalDays = phases.reduce((s, p) => s + p.days, 0);
  if (totalDays > MAX_PLAN_DAYS) return { error: `The plan is ${totalDays} days long; the app takes up to ${MAX_PLAN_DAYS} (about 3 years).` };

  // Start
  let start = dateOf(code.start ?? code.startDate);
  const codeStart = start;
  if (!start) {
    start = today;
    warn('No start date in the code: the plan starts today.');
  } else if (daysBetween(start, today) > 30) {
    warn(`The start date (${start}) was more than a month ago: the plan starts today instead.`);
    start = today;
  } else if (daysBetween(today, start) > 366) {
    warn(`The start date (${start}) is more than a year away: the plan starts today instead.`);
    start = today;
  }

  // Habits
  const habits = [];
  const seen = new Set();
  for (const h of (Array.isArray(code.habits) ? code.habits : []).slice(0, 30)) {
    let name = typeof h === 'string' ? h : h && typeof h === 'object' ? h.name : null;
    if (!name || typeof name !== 'string') continue;
    name = short(name, 40);
    if (!name) continue;
    const auto = AUTO_NAMES.find(([re]) => re.test(name));
    if (auto && !PRESETS.has(nameKey(name))) name = auto[1];
    if (seen.has(nameKey(name))) continue;
    seen.add(nameKey(name));
    const preset = PRESETS.get(nameKey(name));
    const weekly = preset ? preset[3] === 'week' : !!(h && typeof h === 'object' && (h.weekly === true || /week/i.test(String(h.per ?? h.frequency ?? ''))));
    const coreAsked = !!(h && typeof h === 'object' && (h.core === true || h.core === 'true' || h.core === 'yes'));
    if (coreAsked && weekly) warn(`"${name}" is weekly, so it can't decide a day: not a core habit.`);
    habits.push({
      name: preset ? preset[0] : name,
      emoji: preset ? preset[1] : hint(EMOJI_HINTS, name, '✅'),
      stat: preset ? preset[2] : hint(STAT_HINTS, name, 'discipline'),
      per: weekly ? 'week' : undefined,
      core: coreAsked && !weekly,
    });
  }
  if (habits.length > 20) {
    warn('Only the first 20 habits were kept.');
    habits.length = 20;
  }
  const cores = habits.filter((h) => h.core);
  if (cores.length > 6) {
    cores.slice(6).forEach((h) => {
      h.core = false;
    });
    warn('More than 6 core habits: only the first 6 decide a perfect day.');
  }

  // Quits
  const quits = [];
  for (const q of (Array.isArray(code.quits) ? code.quits : []).slice(0, 10)) {
    const name = short(typeof q === 'string' ? q : q && typeof q === 'object' ? q.name || '' : '', 40);
    if (name && !quits.some((x) => nameKey(x) === nameKey(name))) quits.push(name);
  }

  const name = short(typeof code.name === 'string' && code.name.trim() ? code.name : 'My plan', 32);
  return {
    plan: {
      name,
      start,
      codeStart,
      end: shift(start, totalDays - 1),
      totalDays,
      phases,
      body: { sex, age, heightCm, weightKg, fatPct, goalFatPct, maintenance, maintenanceEstimated },
      activityFactor,
      training: { daysPerWeek, split },
      habits,
      quits,
    },
    warnings,
  };
}

/** Finds the plan code in a text (a PDF's text or what you pasted) and checks it. */
export function readPlan(text, options) {
  // The prompt itself (still copied from step 1) has the example code in it.
  if (String(text || '').includes(EXAMPLE_NOTE)) {
    return { error: 'That’s the prompt, not your plan. Copy the plan code from the AI’s answer, then paste it.' };
  }
  const code = findPlanCode(text);
  if (!code) {
    return { error: "Couldn't find the plan code. Ask the AI for the plan code in a code block, then paste it here." };
  }
  return checkPlan(code, options);
}
