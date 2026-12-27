/**
 * Your own plan, made with an AI (Settings → Your plan): the prompt you send it, and reading the
 * plan code it gives back, from the PDF's text or pasted, checked and made safe before the app uses it.
 *
 * The code is JSON:
 *   { app: 'alter-rebirth-plan', version: 1, name, start: 'YYYY-MM-DD',
 *     phases: [{ type: 'build' | 'cut' | 'maintain', days, kcal (vs maintenance), protein (g/kg),
 *                rate: [low, high] (kg/week) }],
 *     body: { sex, age, heightCm, weightKg, fatPct, goalFatPct, maintenance },
 *     training: { daysPerWeek, program: library key | { name, days: [{ name, exercises: [{ name, sets, reps }] }] },
 *                 time: 'HH:MM', lifts: [{ exercise, kg, reps }] },   (version 1 had split instead of program)
 *     sleep: { wake, bed }, habits: [{ name, core, weekly }], quits: [name, or { name, since, perDay }],
 *     money: { income, budget, fixed: [{ name, amount, day }] (or every, next), goals: [{ name, target, saved, by }] }, alterName, guide: 'support' | 'coach', why }
 * Anything missing gets a sensible value, anything unsafe is brought back into range, and every
 * change is listed in `warnings` so you see it before applying the plan. A phase it can't read refuses the plan:
 * without it the ones after would start on other days. `tell` is what to ask the AI then.
 */
import { dayKey, daysBetween, parseDay, shiftDay } from './dates';
import { isGym } from './habitWeek';
import { askedOf, withGoal } from './habitGoals';
import { PLAN_HABITS, nameKey, presetFor } from './habitPresets';
import { fromMin } from './clock';
import { EXERCISES, MUSCLES, exKey, guessMuscle, libraryName, muscleOf } from './exercises';
import { minKcal } from './plan';
import { bigNumIn, dateOf, heightIn, isTwoWay, numIn, readPhase } from './planRead';
import { PROGRAMS, libraryProgram, programForSplit } from './programs';
import { sameKey } from './sameHabit';

export const PLAN_APP = 'alter-rebirth-plan';
const EXAMPLE_NAME = 'PLAN NAME'; // in the prompt's example, so nobody's real plan is taken for it
const EXAMPLE_NOTE = 'Example of the code (fill it in with my plan):';
export const MAX_PLAN_DAYS = 1100;
/** A year of two weeks of cut and two of maintenance is a real way to diet. */
const MAX_PHASES = 26;
const PHASE_DAYS = [7, 400];

/** The phone's language, like "pt-PT", or null. */
function deviceLocale() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().locale || null;
  } catch {
    return null;
  }
}

/** The library programs, one per line, for the prompt. */
const programList = () => PROGRAMS.map((p) => `- "${p.key}": ${p.name} (${p.level}, ${p.place === 'none' ? 'no equipment' : p.place === 'dumbbells' ? 'dumbbells at home' : p.place === 'bar' ? 'calisthenics, with a pull-up bar and parallel bars' : 'gym'}). ${p.blurb}`).join('\n');

/** The prompt to send an AI: it interviews you, then makes the PDF with the plan code. */
export const planPrompt = (today = dayKey(), locale = deviceLocale()) => `I want a personal plan for the app Alter Rebirth: habits, training, food, sleep and money. Interview me first, then make my plan as a PDF the app can read. Today is ${today}.

HOW TO INTERVIEW ME
- Speak my language${locale ? ` (my phone is set to ${locale})` : ''}, or the one I answer in.
- Go through the 8 rounds below in order. Ask one round at a time, number the questions, and wait for my answers. Don't skip a round and don't make up answers.
- Keep questions short and give examples, so I can answer in a few words.
- If I don't know something (body fat, maintenance calories, my lifts), estimate it from what I tell you and say it's an estimate. If I skip a question, use a sensible default and tell me which one you used.
- Be honest and encouraging, never shaming.

Round 1 · Goal
1. What I want: lose fat, build muscle, both, get stronger, or be ready for a date or an event. And why it matters to me: ask until it is one honest sentence in my own words, because the app gives it back to me when I'm about to quit.
2. How long the plan should be (2 weeks to 2 years) and the day it starts.

Round 2 · Body and health
3. Sex, age, height, weight, and body fat % if I know it (if not, ask me to describe how I look and estimate it).
4. Any medical condition, injury, pain, medication, pregnancy, or a past eating disorder.

Round 3 · Daily life
5. My job and how active I am outside training (desk job, on my feet, steps a day).
6. When I usually wake up and go to bed, and how well I sleep.

Round 4 · Training
7. How many days a week I can REALLY train, and how long a workout can be.
8. My experience (never trained, under 1 year, 1 to 3 years, more) and where I train (gym, home with dumbbells, no equipment).
9. What time of day I usually train.
10. My working weights on a few lifts I already do, as weight × reps (for example bench press 60 kg × 8, squat 80 kg × 6, pull-ups 8 reps). "I don't know" is fine.
11. Exercises I love, hate, or can't do because of pain.

Round 5 · Food
12. How I eat now: meals a day, foods I love, foods I won't eat, diet (vegetarian, halal…), allergies, and whether I cook.
13. Whether I already count calories, and how much alcohol I drink.

Round 6 · Habits and quits
14. Daily habits I want (for example water, reading, steps, stretching, journaling, skincare), and the 2 to 5 that make a day "perfect": my core habits.
15. Anything I want to quit (for example smoking, vaping, porn, sugar, endless scrolling, gambling): if I've already stopped, since when, and about how much it cost me a day.

Round 7 · Money (I can skip it)
16. What comes in each month, and how much I want to spend in total (fixed costs included). If I don't know, help me find a number I can keep: list what I usually spend and suggest a budget.
17. My fixed costs, how often I pay each and the day it is charged: gym, phone, Spotify, transport pass, insurance.
18. What I'm saving for (for example a driving licence, a trip, an emergency fund): how much, by when, and what I already have for it.
Round totals are enough. Never ask for my bank, account numbers, passwords or API keys, and don't recommend specific investments: the app connects to Trading 212 and Kraken by itself.

Round 8 · My alter
19. In the app, my "alter" is the stronger version of me that grows as I keep my habits. What do I want to call it? (Suggest 3 names if I'm not sure.)
20. How should it treat me? "support": it measures, shows me the numbers and stays quiet. "coach": it speaks first, asks for one habit at a time, holds me to the hour I promise and insists when I slip. If I have started and dropped plans before, tell me coach is probably the better one.

Then show me a short summary of everything and ask if I want changes. Make the PDF only when I say it's good.

PLAN RULES
- The plan is phases in order. Each phase is "build" (eat above maintenance to gain muscle), "cut" (below maintenance to lose fat) or "maintain". They can come in any order and repeat (maintain, cut, maintain, build, cut...). Each lasts 14 to ${PHASE_DAYS[1]} days, with at most 12 phases and ${MAX_PLAN_DAYS} days in all. A deload, diet break, recomp or reverse diet is a "maintain".
- Daily calories compared with maintenance: build +200 to +500, cut -300 to -700, maintain 0.
- Never below 1500 kcal a day for men or 1200 for women, and never losing more than 1% of body weight a week.
- Protein 1.6 to 2.4 g per kg of body weight a day, at the top of the range in a cut.
- Weekly weight change aim, as a range in kg: build about +0.2 to +0.5, cut about -0.3 to -0.8, maintain -0.1 to +0.1.
- For these habits use exactly these names, because the app ticks them by itself: "${PLAN_HABITS.weighIn}", "${PLAN_HABITS.logFood}", "${PLAN_HABITS.protein}", "${PLAN_HABITS.gym}".
- When a habit has an amount, put it at the start or end of its name: "8,000 steps", "2.5L of water", "Sleep 8 hours", "Read 20 min". The app keeps it as a goal I can change.
- If I mention a medical condition, an injury that hurts, an eating disorder, pregnancy, or I'm under 18: tell me to see a doctor first and keep the plan at maintenance.
- If I drink alcohol every day or take sleeping or anxiety pills and want to quit: tell me that stopping all at once can be dangerous and that a doctor has to plan it with me.

TRAINING
Don't ask me to pick a program: choose the one from the app's library below that fits my days, experience and equipment, and tell me why. I can switch to another one in the app's Train tab at any time.
${programList()}
Only if none of them fits me (an injury, a sport, exercises I can't do), write my own program instead (format below), with 10 to 20 hard sets per muscle a week and exercise names in English as a gym would say them.
In the app I log every set as weight × reps and how many reps I had left (RIR). It fills in my targets from last time, so put the working weights I told you in "lifts" and it starts from those. Never invent lifts I didn't give you.

THE PDF
Make a PDF named "My Alter plan" with:
1. My goal, my numbers and why the plan fits me, in a few lines.
2. Each phase with its dates, daily calories, protein and weekly weight change.
3. Food: my daily calories and macros, a sample day of eating with foods I like, and 5 easy high-protein options.
4. Training: my program and why, its workouts, and how to progress: stop each set with 1 to 3 reps left, and when I hit the top of the rep range on every set, add weight next time.
5. Sleep and recovery, from my wake and bed times.
6. My habits (core ones marked) and what I'm quitting, with a tip for each quit for the first 2 weeks.
7. If I answered round 7, my money on half a page: what is left each day after fixed costs, how much a week gets me to each goal, and 3 small changes that would help me most.
8. Last, a section "App code" with the code below, filled in for my plan. Use a monospace font small enough that no line wraps, one item per line, plain JSON with no comments.

${EXAMPLE_NOTE}
{
  "app": "${PLAN_APP}",
  "version": 2,
  "name": "${EXAMPLE_NAME}",
  "start": "YYYY-MM-DD",
  "phases": [
    {"type": "cut", "days": 84, "kcal": -450, "protein": 2.2, "rate": [-0.6, -0.3]},
    {"type": "maintain", "days": 28, "kcal": 0, "protein": 2.0, "rate": [-0.1, 0.1]}
  ],
  "body": {"sex": "male", "age": 24, "heightCm": 178, "weightKg": 82, "fatPct": 20, "goalFatPct": 14, "maintenance": 2650},
  "training": {
    "daysPerWeek": 4,
    "program": "ul4",
    "time": "18:00",
    "lifts": [
      {"exercise": "Bench press", "kg": 60, "reps": 8},
      {"exercise": "Pull-up", "kg": 0, "reps": 6}
    ]
  },
  "sleep": {"wake": "07:30", "bed": "23:30"},
  "habits": [
    {"name": "${PLAN_HABITS.logFood}", "core": true},
    {"name": "Read", "core": false},
    {"name": "Cardio", "core": false, "times": 2}
  ],
  "quits": [{"name": "Smoking", "since": "2026-12-20", "perDay": 4.5}],
  "money": {
    "income": 900, "budget": 400,
    "fixed": [
      {"name": "Gym", "amount": 30, "day": 1},
      {"name": "Phone", "amount": 15, "day": 8}
    ],
    "goals": [
      {"name": "Driving licence", "target": 700, "saved": 100, "by": "2027-07-01"}
    ]
  },
  "alterName": "Atlas",
  "guide": "coach",
  "why": "I want to be the friend who shows up, not the one who is always tired"
}

About the code:
- "name" is a short name for my plan. "start" is the first day, as YYYY-MM-DD. The "days" of all phases added up is the plan's length.
- "type" is exactly "build", "cut" or "maintain", in English, with nothing added.
- "days" is a whole number. Never weeks, months or dates.
- "kcal" is a plain number: calories a day compared with maintenance. Negative in a cut, positive in a build, 0 in maintain. No units, no text, and not the total.
- "rate" is two plain numbers: the weekly weight change in kg, low then high. It must match "kcal" (kcal × 7 / 7700).
- "maintenance" is my maintenance calories a day (your estimate if I don't know).
- "program" is the key of the library program you chose. For my own program, use an object instead of the key:
  "program": {"name": "My plan", "days": [{"name": "Upper", "exercises": [{"name": "Bench press", "sets": 3, "reps": "8-12"}]}]}
- "lifts": only the working weights I told you, in kg (0 for bodyweight, like pull-ups). An empty list if I gave none.
- Times are 24-hour HH:MM.
- "money" is in euros a month. "budget" is everything I spend, fixed costs included. "fixed" lists each fixed cost once, the gym too, with its "day" of the month (1 to 31). One I don't pay by the month has "every" ("week", "2 weeks" or "year"), its "amount" each time, and "next", the date of its next payment, instead of "day". In "goals", "by" is a date or null. Put null or an empty list for anything I skipped.
- Habit and quit names in English and short. "core": true marks the 2 to 5 core habits, which must be things for every day. "times" is how many times a week, only for a habit that isn't for every day ("${PLAN_HABITS.gym}" follows my workouts by itself). In "quits", "since" is the day I stopped (null if I haven't yet) and "perDay" what it cost me a day in euros (null if nothing). Add "weekly": true for a habit done once a week.

After the PDF, also put the same code in the chat in a code block, so I can copy it. If you can't make files, give me the whole plan in the chat with the code in a code block.

End with: "Open Alter Rebirth, go to Settings > Your plan, and import this PDF (or paste the code)."

Start with round 1.`;

// ---------- Finding the code in text ----------

/** Typographic quotes, dashes and invisible spaces (from PDFs and chat apps) back to plain JSON. */
const cleanText = (t) =>
  t
    .replace(/[“”„‟″‶＂«»]/g, '"')
    .replace(/[‘’‚‛′]/g, "'")
    .replace(/[−‒–—﹣－]/g, '-')
    // 2,2 for 2.2: after a comma JSON has a name, never a digit.
    .replace(/(:[ \t]*[+-]?\d+),(\d+)(?=\s*[,}])/g, '$1.$2')
    .replace(/[  -   　]/g, ' ')
    .replace(/[​-‍⁠﻿]/g, '')
    .replace(/\r\n?/g, '\n');

const BAD_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

/**
 * Lenient JSON: also takes trailing commas, comments, single quotes, unquoted keys, a + before numbers and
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
      if ((src[i] === '/' && src[i + 1] === '/') || src[i] === '#') {
        while (i < n && src[i] !== '\n') i += 1;
      } else if (src[i] === '/' && src[i + 1] === '*') {
        const end = src.indexOf('*/', i + 2);
        if (end < 0) fail();
        i = end + 2;
      } else return;
    }
  };
  const str = () => {
    const q = src[i];
    const over = q === '"' ? /^"\s*([,:}\]]|\/[/*]|#|$)/ : /^'\s*([,:}\]]|\/[/*]|#|$)/;
    i += 1;
    let s = '';
    // A quote with more words after it is part of the text: "I'm "done" being tired".
    while (i < n && (src[i] !== q || !over.test(src.slice(i, i + 60)))) {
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
        if (src[i] === '"' || src[i] === "'") key = str();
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
    if (ch === '"' || ch === "'") return str();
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

const MARKER = /alter[\s-]*rebirth[\s-]*plan/gi;

/** The phases of a plan code, also under a name of the AI's own, or null. */
function phasesOf(o) {
  const key = Object.keys(o).find((k) => /^(phases|fases)$/i.test(k));
  const list = key ? o[key] : null;
  return Array.isArray(list) ? list : list && typeof list === 'object' ? Object.values(list) : null;
}
const isPlanObject = (o) => !!o && typeof o === 'object' && !Array.isArray(o) && (!!phasesOf(o) || o.app === PLAN_APP);

/** The example of the prompt, still as it was (today's, and the one older versions of the app had). */
const isExample = (o) => (o.name === EXAMPLE_NAME && !dateOf(o.start)) || (o.name === 'Lean by summer' && o.start === '2027-01-04' && o.body?.heightCm === 178 && o.body?.weightKg === 82);

/** Every plan code in a text, as objects, in the order they come. */
function planCodes(raw) {
  const text = cleanText(String(raw || ''));
  // Only the braces shortly before the name of the app or of the phases can open one.
  const starts = new Set();
  for (const mark of [...text.matchAll(MARKER), ...text.matchAll(/(?:phases|fases)["']?\s*:/gi)].slice(-60)) {
    let braces = 0;
    for (let i = mark.index; i >= 0 && braces < 12; i -= 1) {
      if (text[i] !== '{') continue;
      braces += 1;
      starts.add(i);
    }
  }
  return [...starts]
    .sort((a, b) => a - b)
    .map((s) => parseAt(text, s))
    .filter(isPlanObject);
}

/** The plan code in a text: the last one, as an AI corrects itself further down. Null without one. */
export function findPlanCode(raw) {
  const all = planCodes(raw);
  const real = all.filter((o) => !isExample(o));
  const named = real.filter((o) => o.app === PLAN_APP);
  return named.at(-1) ?? real.at(-1) ?? all.at(-1) ?? null;
}

/** Is this meant to be a plan, readable or not? Then `readPlan` says what is wrong with it. */
export const looksLikePlan = (raw) => {
  const text = String(raw || '');
  return !text.includes(EXAMPLE_NOTE) && (/["“”'«]alter-rebirth-plan/i.test(text) || !!findPlanCode(text));
};

// ---------- Checking the plan ----------

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const round = (v, step = 1) => Number((Math.round(v / step) * step).toFixed(6));
const r2 = (v) => Math.round(v * 100) / 100;
const shift = shiftDay;
const short = (s, max) => String(s).replace(/\s+/g, ' ').trim().slice(0, max);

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

// Habits the app ticks itself, under the names people (and AIs) tend to give them.
const AUTO_NAMES = [
  [/\b(lift|train)\w* weights?\b|weights?[ -]?(train|lift)|^weights\b/i, PLAN_HABITS.gym],
  [/weigh/i, PLAN_HABITS.weighIn],
  [/(log|track|count).*(food|meal|calorie|kcal|macro)|food (log|diary)/i, PLAN_HABITS.logFood],
  [/(hit|reach|eat).*protein|protein (goal|target)/i, PLAN_HABITS.protein],
  [/^(go to the )?gym\b|^(work ?out|lift|train)\b/i, PLAN_HABITS.gym],
];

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
/** Times a week the plan gives a habit: Gym goes by the workouts, the others by "times" or words like "3x a week". 7 when it doesn't say. */
function timesAsked(name, h, workouts) {
  if (isGym({ name })) return workouts >= 1 ? workouts : 7;
  if (!h || typeof h !== 'object') return 7;
  const asked = h.times ?? h.timesPerWeek ?? /^\s*([1-6])\s*(?:x|×|times)/i.exec(String(h.per ?? h.frequency ?? ''))?.[1];
  // "2 per day" and "6:30" say nothing about the week.
  const said = /(?:\/|\b(?:a|per|each|every|por|ao))\s*(?:day|dia)\b|\d:\d/i.test(asked) ? null : numIn(asked);
  return said >= 1 && said < 7 ? Math.round(said) : 7;
}

const hint = (list, name, fallback) => (list.find(([re]) => re.test(name.toLowerCase())) || [null, fallback])[1];

const DEFAULT_KCAL = { build: 300, cut: -500, maintain: 0 };
const KCAL_RANGE = { build: [0, 800], cut: [-1000, 0], maintain: [-250, 250] };
const DEFAULT_PROTEIN = { build: 2.0, cut: 2.2, maintain: 1.8 };
const LABEL = { build: 'Build', cut: 'Cut', maintain: 'Maintain' };
/** How far (kg a week) the weekly change can be from what the calories lead to. Water and glycogen explain that much. */
const RATE_OFF = 0.35;
const signed = (n) => `${n > 0 ? '+' : ''}${n}`;

/** The weekly weight change a calorie change leads to, as a range in kg/week. */
function rateFor(type, kcal) {
  if (type === 'maintain') return [-0.1, 0.1];
  const mid = (kcal * 7) / 7700;
  const lo = round(mid - 0.1, 0.05);
  const hi = round(mid + 0.1, 0.05);
  return type === 'cut' ? [r2(Math.min(lo, -0.15)), r2(Math.min(hi, -0.05))] : [r2(Math.max(lo, 0.05)), r2(Math.max(hi, 0.15))];
}

/** A time of day as 'HH:MM' from "7:30", "07h30", "7h", "7.30", "07:30:00", "7:30 pm" or "19:00", or null. A range gives its start. */
export function timeOf(v) {
  const said = String(v ?? '').trim().replace(/^(\d{1,2})\s*h(?!\d)/i, '$1:00');
  const m = /^(\d{1,2})(?:[:h.](\d{2}))?(?::\d{2})?\s*(am|pm|a\.m\.|p\.m\.)?(?:\s*(?:-|to\b|até\b).*)?$/i.exec(said);
  // "6:30-7:30 pm" doesn't say which half of the day it starts in.
  if (!m || (!m[2] && !m[3]) || (!m[3] && /[ap]\.?m\.?$/i.test(said))) return null;
  let h = Number(m[1]);
  const min = Number(m[2] || 0);
  const ap = (m[3] || '').toLowerCase()[0];
  if (ap === 'p' && h < 12) h += 12;
  if (ap === 'a' && h === 12) h = 0;
  if (h > 23 || min > 59) return null;
  return fromMin(h * 60 + min);
}

/** A rep range [low, high] from 10, "8-12", "8 to 12", [8, 12] or "5x5" (5 reps), or null. */
function repsOf(v) {
  let lo;
  let hi;
  if (Array.isArray(v)) [lo, hi] = [numIn(v[0]), numIn(v[1] ?? v[0])];
  else if (typeof v === 'number') [lo, hi] = [v, v];
  else {
    const t = String(v ?? '').toLowerCase();
    let m = /(\d+)\s*(?:[-–—~]|to|a|até)\s*(\d+)/.exec(t);
    if (m) [lo, hi] = [Number(m[1]), Number(m[2])];
    else if ((m = /\d+\s*x\s*(\d+)/.exec(t))) [lo, hi] = [Number(m[1]), Number(m[1])];
    else if ((m = /(\d+)/.exec(t))) [lo, hi] = [Number(m[1]), Number(m[1])];
  }
  if (!(lo > 0) || !(hi > 0)) return null;
  lo = Math.round(clamp(lo, 1, 100));
  hi = Math.round(clamp(hi, lo, 100));
  return [lo, hi];
}

/** An exercise name: the library's if it's one of them, or the name given (capitalised). */
function exerciseName(raw) {
  const lib = libraryName(raw);
  if (lib) return { name: lib, lib: true };
  const n = short(raw, 40);
  return n ? { name: n.charAt(0).toUpperCase() + n.slice(1), lib: false } : null;
}

const splitForProgram = (key) => (/^ul|^pb|^lower/.test(key || '') ? 'upper-lower' : /^ppl|^cba|^bro/.test(key || '') ? 'ppl' : 'full-body');

/** The program in the code: a library key ({ key }), your own program ({ custom }), or null. */
function readProgram(raw, warn) {
  if (raw == null || raw === '') return null;
  if (typeof raw === 'string') {
    const k = raw.trim().toLowerCase();
    const byKey = libraryProgram(k) || PROGRAMS.find((p) => exKey(p.name) === exKey(raw));
    if (byKey) return { key: byKey.key };
    warn(`The program "${short(raw, 30)}" isn't in the app: picked one for your training days instead.`);
    return null;
  }
  if (typeof raw !== 'object' || !Array.isArray(raw.days)) return null;
  const days = [];
  raw.days.slice(0, 7).forEach((d, i) => {
    if (!d || typeof d !== 'object' || !Array.isArray(d.exercises)) return;
    const exercises = [];
    for (const e of d.exercises.slice(0, 14)) {
      const named = exerciseName(typeof e === 'string' ? e : e?.name ?? e?.exercise);
      if (!named || exercises.some((x) => x.name === named.name)) continue;
      const sets = Math.round(clamp(numIn(e?.sets) ?? 3, 1, 8));
      const reps = repsOf(e?.reps) || (EXERCISES[named.name]?.reps ? [...EXERCISES[named.name].reps] : [8, 12]);
      const ex = { name: named.name, sets, reps };
      if (!named.lib) {
        const m = muscleOf(e?.muscle) || guessMuscle(named.name);
        if (MUSCLES[m]) ex.muscle = m;
      }
      exercises.push(ex);
    }
    if (exercises.length) days.push({ id: `d${days.length + 1}`, name: short(d.name || `Workout ${String.fromCharCode(65 + i)}`, 30), exercises });
  });
  if (!days.length) {
    warn("The program in the code had no exercises the app could read: picked one for your training days instead.");
    return null;
  }
  return { custom: { name: short(raw.name || 'My program', 40), days } };
}

/** Kilos in 60, "62,5 kg", "135 lb" or "80 kg (176 lb)". Null for "3x5 @ 80", where the first number isn't the weight. */
function kilosIn(v) {
  if (typeof v !== 'string') return numIn(v);
  const pounds = /lb|pound/i.test(v);
  const kg = /(\d+(?:[.,]\d+)?)\s*kg/i.exec(v)?.[1];
  if (kg && (pounds || /x|×/i.test(v))) return numIn(kg);
  if (!pounds) return /x|×/i.test(v) ? null : numIn(v);
  const lb = numIn(v);
  return lb == null ? null : lb / 2.2046;
}

/** Working weights you already lift: [{ name, kg, reps }]. */
function readLifts(raw, warn) {
  const lifts = [];
  for (const l of (Array.isArray(raw) ? raw : []).slice(0, 20)) {
    if (!l || typeof l !== 'object') continue;
    const named = exerciseName(l.exercise ?? l.name);
    const pounds = numIn(l.lb ?? l.lbs);
    const kg = kilosIn(l.kg ?? l.weight ?? l.weightKg) ?? (pounds == null ? null : pounds / 2.2046);
    const reps = numIn(l.reps);
    if (!named || kg == null || lifts.some((x) => x.name === named.name)) continue;
    if (kg > 400) {
      warn(`${named.name}: ${kg} kg looks wrong, left out.`);
      continue;
    }
    lifts.push({ name: named.name, kg: round(clamp(kg, 0, 400), 0.5), reps: Math.round(clamp(reps ?? 8, 1, 50)) });
  }
  return lifts;
}

function readSleep(raw) {
  const sl = raw && typeof raw === 'object' ? raw : {};
  const wake = timeOf(sl.wake ?? sl.wakeUp ?? sl.wakeTime);
  // "sleep": "8h" is how long, not when.
  const bed = timeOf(sl.bed ?? sl.bedtime ?? sl.bedTime ?? (/h$/i.test(sl.sleep) ? null : sl.sleep));
  return wake || bed ? { wake, bed } : null;
}

/** Euros in 4.5, "4,50 €" or "1 pack (5 €)". Null for "20 cigarettes". */
function costIn(v) {
  if (typeof v !== 'string') return numIn(v);
  const [, before, after] = /(?:€|eur)\s*(\d[\d.,]*)|(\d[\d.,]*)\s*(?:€|eur)/i.exec(v) || [];
  return before || after ? bigNumIn(before || after) : /[a-z]/i.test(v) ? null : bigNumIn(v);
}

/** When a fixed cost is charged. Without a date, one paid by the week starts today and a yearly one has just been paid. */
function readWhen(f) {
  const every = String(f.every ?? '').toLowerCase();
  const next = dateOf(String(f.next ?? '')) || dateOf(String(f.day ?? ''));
  const today = dayKey();
  if (/fort|quinz|bi-?week|(2|two|other|second).*week/.test(every)) return { weeks: 2, from: next || today };
  if (/week|seman/.test(every)) return { weeks: 1, from: next || today };
  if (/year|annu|ano|anu/.test(every)) {
    const day = next || shiftDay(today, -1);
    return { dayOfMonth: Number(day.slice(8)), month: Number(day.slice(5, 7)) };
  }
  return { dayOfMonth: next ? Number(next.slice(8)) : Math.round(clamp(numIn(f.day ?? f.dayOfMonth) ?? 1, 1, 31)) };
}

function readMoney(raw) {
  const m = raw && typeof raw === 'object' ? raw : {};
  const amount = (v, max) => {
    const n = bigNumIn(v) * (/\d\s*(?:k|mil)\b/i.test(v) ? 1000 : 1);
    return n != null && n > 0 ? Math.round(clamp(n, 0, max) * 100) / 100 : null;
  };
  const list = (v) => (Array.isArray(v) ? v : []).filter((x) => x && typeof x === 'object');
  const fixed = [];
  for (const f of list(m.fixed ?? m.subscriptions ?? m.fixedCosts).slice(0, 20)) {
    const name = short(f.name || '', 30);
    const a = amount(f.amount ?? f.cost ?? f.price, 100000);
    if (!name || !a || fixed.some((x) => nameKey(x.name) === nameKey(name))) continue;
    fixed.push({ name, amount: a, ...readWhen(f) });
  }
  // Plans made before the gym was one of the fixed costs have it on its own.
  const gym = amount(m.gymMonthly ?? m.gym ?? m.gymFee, 500);
  if (gym && !fixed.some((x) => /gym|gin[aá]sio/i.test(x.name))) fixed.push({ name: 'Gym', amount: gym, dayOfMonth: 1 });
  const goals = [];
  for (const g of list(m.goals ?? m.savings).slice(0, 10)) {
    const name = short(g.name || '', 30);
    const target = amount(g.target ?? g.amount, 10000000);
    if (!name || !target || goals.some((x) => nameKey(x.name) === nameKey(name))) continue;
    goals.push({ name, target, saved: amount(g.saved, 10000000) || 0, by: dateOf(g.by ?? g.date) });
  }
  const out = {
    income: amount(m.income, 100000),
    budget: amount(m.budget ?? m.spend, 100000),
    fixed,
    goals,
  };
  return out.income || out.budget || fixed.length || goals.length ? out : null;
}

function readName(raw) {
  const n = typeof raw === 'string' ? short(raw.replace(/["<>]/g, ''), 20) : '';
  return n || null;
}

export const WHY_MAX = 140;
function readWhy(raw) {
  const text = typeof raw === 'string' ? raw.replace(/["“”]/g, '').replace(/\s+/g, ' ').trim() : '';
  return text ? text.slice(0, WHY_MAX) : null;
}

/** Activity factor from training days, for the maintenance estimate. */
export const activityForDays = (days) => (days == null ? 1.55 : days <= 0 ? 1.2 : days <= 2 ? 1.375 : days <= 5 ? 1.55 : 1.725);

/** "1 April 2027". */
const inFull = (day) => parseDay(day).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });

/** "2", or "1, 3 and 5". */
const inWords = (list) => (list.length === 1 ? `${list[0]}` : `${list.slice(0, -1).join(', ')} and ${list.at(-1)}`);

const AGAIN = 'Then send me the whole code again in a code block.';
const SEND_IT = 'Send me the plan code from my prompt, filled in with my plan, whole and as plain JSON in a code block.';

/**
 * Checks a plan code and returns { plan, warnings }, or { error, tell } with what to ask the AI. `current` is the plan
 * in use: its numbers fill what the code leaves out.
 */
export function checkPlan(code, { today = dayKey(), current = {} } = {}) {
  if (!isPlanObject(code)) return { error: "This isn't an Alter Rebirth plan code.", tell: SEND_IT };
  if (isExample(code)) {
    return { error: 'This is the example from the prompt, not your plan. Ask the AI to fill the code in with your plan.', tell: `That code is still the example from my prompt. Fill it in with my own plan. ${AGAIN}` };
  }
  const warnings = [];
  const warn = (t) => warnings.push(t);

  // Body
  const b = code.body && typeof code.body === 'object' ? code.body : {};
  const sex = sexOf(b.sex) ?? sexOf(current.sex);
  let age = numIn(b.age);
  if (age != null) age = Math.round(clamp(age, 13, 99));
  let heightCm = heightIn(b.heightCm ?? b.height);
  if (heightCm != null) heightCm = Math.round(clamp(heightCm, 120, 230));
  const pounds = numIn(b.weightLb ?? b.weightLbs);
  let weightKg = numIn(b.weightKg ?? b.weight) ?? (pounds == null ? null : pounds / 2.2046);
  // Pounds: over 250, or a weight that would mean a BMI over 50 at this height.
  const hM = (heightCm ?? current.heightCm ?? 170) / 100;
  if (weightKg != null && weightKg <= 660 && (weightKg > 250 || (weightKg > 140 && weightKg / (hM * hM) > 50))) {
    weightKg /= 2.2046;
    warn(`The weight looked like pounds: read it as ${weightKg.toFixed(1)} kg.`);
  }
  if (weightKg != null) weightKg = round(clamp(weightKg, 30, 250), 0.1);
  let fatPct = numIn(b.fatPct ?? b.bodyFat);
  if (fatPct != null) fatPct = round(clamp(fatPct <= 1 ? fatPct * 100 : fatPct, 3, 60), 0.1);
  let goalFatPct = numIn(b.goalFatPct ?? b.targetFatPct);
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
  let daysPerWeek = numIn(t.daysPerWeek ?? (typeof t.days === 'number' || typeof t.days === 'string' ? t.days : null) ?? t.sessionsPerWeek);
  if (daysPerWeek != null) daysPerWeek = Math.round(clamp(daysPerWeek, 0, 7));
  const split = splitOf(t.split);
  const read = readProgram(t.program ?? t.programKey ?? (Array.isArray(t.days) ? { name: t.name, days: t.days } : null), warn);
  const programKey = read?.key ?? (read?.custom ? null : programForSplit(split, daysPerWeek));
  const customProgram = read?.custom ?? null;
  if (daysPerWeek == null) daysPerWeek = customProgram ? Math.min(7, customProgram.days.length) : libraryProgram(programKey).perWeek;
  const activityFactor = activityForDays(daysPerWeek);
  const lifts = readLifts(t.lifts ?? t.startingWeights ?? t.currentLifts, warn);
  const trainTime = timeOf(t.time ?? t.trainTime);

  const saidKcal = b.maintenance ?? b.maintenanceKcal ?? b.tdee;
  let maintenance = bigNumIn(saidKcal);
  let maintenanceEstimated = false;
  if (maintenance == null || maintenance < 1200 || maintenance > 5000) {
    const basal = 10 * W + 6.25 * H - 5 * A + (sex === 'female' ? -161 : 5);
    maintenance = basal * activityFactor;
    maintenanceEstimated = true;
    warn(`Maintenance wasn't in the code: estimated at ${round(maintenance, 10)} kcal from your numbers.`);
  }
  maintenance = round(maintenance, 10);

  // Phases
  const raw = (phasesOf(code) || []).filter((p) => p != null && p !== '');
  const wrong = [];
  const written = raw.map((p, k) => (typeof p === 'object' ? readPhase(p, raw[k + 1], maintenance) : {}));
  written.forEach((r, k) => {
    // "Peak" or "Phase 2" says nothing, but its calories do.
    if (!r.type && r.kcal) {
      const change = r.kcal.total ? r.kcal.value - maintenance : r.kcal.value;
      r.type = change > 100 ? 'build' : change < -100 ? 'cut' : 'maintain';
      warn(`Phase ${k + 1} doesn't say what it is: its calories make it a ${LABEL[r.type]}.`);
    }
    const said = short(raw[k].type ?? raw[k].name ?? '', 24);
    if (!r.type) wrong.push({ k, what: said ? `it's called "${said}", and the app only knows Build, Cut and Maintain` : "it doesn't say if it's a Build, a Cut or a Maintain" });
    else if (!(r.days > 0)) wrong.push({ k, what: `it's a ${LABEL[r.type]}, but it doesn't say for how many days` });
    else if (r.days > PHASE_DAYS[1] + 1) wrong.push({ k, what: `${Math.round(r.days)} days is too long for one phase` });
  });
  if (!raw.length) return { error: 'This plan has no phases. Ask the AI for the whole code again.', tell: `The code has no phases. Fill "phases" in like in my prompt. ${AGAIN}` };
  if (wrong.length) {
    const list = wrong.map(({ k }) => k + 1);
    const which = `${list.length === 1 ? 'phase' : 'phases'} ${inWords(list)}`;
    return {
      error: `The app can't read ${which}${raw.length > 1 ? ` of ${raw.length}` : ''}: ${wrong[0].what}. Without ${list.length === 1 ? 'it' : 'them'} the dates would be wrong, so nothing was imported.`,
      tell: `The app can't read ${which} of the code. In every phase, "type" must be exactly "build", "cut" or "maintain", "days" a whole number from 14 to ${PHASE_DAYS[1]}, and "kcal" a plain number compared with maintenance. ${AGAIN}`,
    };
  }
  // The same note about several phases is said once.
  const notes = new Map();
  const phases = written.map((r, k) => {
    const { type } = r;
    const note = (text) => notes.set(`${type} ${text}`, { type, text, list: [...(notes.get(`${type} ${text}`)?.list || []), k + 1] });
    let days = Math.round(r.days);
    if (days < PHASE_DAYS[0]) note(`${days} ${days === 1 ? 'day is' : 'days are'} too few, set to ${PHASE_DAYS[0]}.`);
    days = clamp(days, ...PHASE_DAYS);

    // Its calories. `own` stays true while they are the ones the AI meant: only then does its weekly change still fit.
    const way = { build: 1, cut: -1, maintain: 0 }[type];
    const byRate = r.rate && way && way * (r.rate[0] + r.rate[1]) > 0 ? round((((r.rate[0] + r.rate[1]) / 2) * 7700) / 7, 10) : null;
    let own = true;
    let kcal = r.kcal ? r.kcal.value - (r.kcal.total ? maintenance : 0) : null;
    if (kcal != null && way && Math.round(kcal) === 0) kcal = null; // a cut with nothing cut
    if (kcal == null) {
      kcal = byRate ?? DEFAULT_KCAL[type];
      own = byRate != null;
      if (way) note(`no calories the app can read, so it uses ${signed(kcal)} a day${own ? ', from its weekly change' : ''}.`);
    } else if (way && way * kcal < 0) {
      if (r.kcal.total) {
        note(`${Math.round(r.kcal.value)} kcal a day is ${way > 0 ? 'under' : 'over'} your maintenance, so it uses ${signed(DEFAULT_KCAL[type])} a day.`);
        kcal = DEFAULT_KCAL[type];
        own = false;
      } else {
        kcal = -kcal;
        note(`read as ${signed(Math.round(kcal))} kcal a day.`);
      }
    }
    const [kLo, kHi] = KCAL_RANGE[type];
    if (kcal < kLo || kcal > kHi) {
      const fixed = clamp(kcal, kLo, kHi);
      note(`${signed(Math.round(kcal))} kcal is out of range for a ${LABEL[type].toLowerCase()}, set to ${signed(fixed)}.`);
      kcal = fixed;
      own = false;
    }
    const floor = minKcal({ sex });
    if (maintenance + kcal < floor) {
      note(`raised to ${floor} kcal a day, the safe minimum.`);
      kcal = Math.min(0, floor - maintenance);
      own = false;
    }
    kcal = round(kcal, 10);

    let { protein } = r;
    if (protein != null && protein > 4) protein /= W; // grams a day, not per kg
    if (protein != null && (protein < 1 || protein > 4)) {
      note(`the protein can't be right, set to ${DEFAULT_PROTEIN[type]} g per kg.`);
      protein = null;
    }
    protein = protein == null ? DEFAULT_PROTEIN[type] : round(clamp(protein, 1.2, 3), 0.1);

    // The weekly change the weight is held to. One that doesn't go with the calories would call a good week a bad one.
    const usual = rateFor(type, kcal);
    let rate = own && r.rate ? [clamp(r.rate[0], -1.5, 1), clamp(r.rate[1], -1.5, 1)].map(r2) : usual;
    if (rate !== usual) {
      const fits = type === 'build' ? rate[1] > 0 && rate[0] >= -0.05 : type === 'cut' ? rate[0] < 0 && rate[1] <= 0.05 : rate[0] <= 0 && rate[1] >= 0;
      const off = Math.abs(rate[0] + rate[1] - usual[0] - usual[1]) / 2;
      if (!fits || off > RATE_OFF || (type === 'maintain' && rate[1] - rate[0] > 0.5)) {
        rate = usual;
        note(`its weekly change didn't go with its calories, set to ${rate.map(signed).join(' to ')} kg.`);
      }
    }
    if (type === 'cut' && rate[0] < -0.01 * W) {
      rate = [r2(-0.01 * W), r2(Math.max(rate[1], -0.01 * W + 0.15))];
      note(`losing faster than 1% of your weight a week isn't safe, the aim was eased.`);
    }
    return { type, days, kcal, protein, rate };
  });
  for (const { type, text, list } of notes.values()) warn(`${list.length > 1 ? 'Phases' : 'Phase'} ${inWords(list)} (${LABEL[type]}): ${text}`);
  const totalDays = phases.reduce((s, p) => s + p.days, 0);
  if (phases.length > MAX_PHASES || totalDays > MAX_PLAN_DAYS) {
    const [has, max] = phases.length > MAX_PHASES ? [`${phases.length} phases`, MAX_PHASES] : [`${totalDays} days`, `${MAX_PLAN_DAYS} (about 3 years)`];
    return { error: `This plan has ${has} and the app takes up to ${max}. Ask the AI for a shorter one.`, tell: `The app takes plans of up to ${MAX_PLAN_DAYS} days and ${MAX_PHASES} phases. Make mine fit. ${AGAIN}` };
  }
  if (age != null && age < 18 && phases.some((p) => p.type === 'cut')) warn('You are under 18: talk to a doctor before you eat less than your body needs.');
  if (fatPct != null && goalFatPct != null && goalFatPct > fatPct && phases.every((p) => p.type !== 'build')) warn(`The goal, ${goalFatPct}% fat, is above the ${fatPct}% you have now. Check it with the AI.`);

  // Start
  const saidStart = code.start ?? code.startDate;
  let start = dateOf(saidStart) ?? written[0].start;
  const codeStart = start;
  if (start && isTwoWay(saidStart)) warn(`The start, ${short(saidStart, 12)}, was read as ${inFull(start)}.`);
  if (!start) {
    start = today;
    warn(saidStart ? `The start date ("${short(saidStart, 20)}") can't be read: the plan starts today.` : 'No start date in the code: the plan starts today.');
  } else if (shift(start, totalDays) <= today) {
    warn(`By its dates (from ${inFull(start)}) this plan is over already: it starts today instead.`);
    start = today;
  } else if (daysBetween(start, today) > 30) {
    warn(`The start date (${inFull(start)}) was more than a month ago: the plan starts today instead.`);
    start = today;
  } else if (daysBetween(today, start) > 366) {
    warn(`The start date (${inFull(start)}) is more than a year away: the plan starts today instead.`);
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
    if (auto && !presetFor(name)) name = auto[1];
    if (seen.has(sameKey(name))) continue;
    seen.add(sameKey(name));
    // "10k steps": Steps, with 10,000 as its goal.
    const asked = withGoal({ name });
    name = asked.name;
    const preset = presetFor(name);
    const times = timesAsked(name, h, daysPerWeek);
    const weekly = times < 7 || (preset ? preset[3]?.per === 'week' : !!(h && typeof h === 'object' && (h.weekly === true || /week/i.test(String(h.per ?? h.frequency ?? '')))));
    const coreAsked = !!(h && typeof h === 'object' && (h.core === true || /^(true|yes|sim)$/i.test(h.core)));
    if (coreAsked && weekly) warn(`"${name}" is weekly, so it can't decide a day: not a core habit.`);
    habits.push({
      name: preset ? preset[0] : name,
      emoji: preset ? preset[1] : hint(EMOJI_HINTS, name, '✅'),
      stat: preset ? preset[2] : hint(STAT_HINTS, name, 'discipline'),
      per: weekly ? 'week' : undefined,
      ...(times < 7 ? { times } : {}),
      core: coreAsked && !weekly,
      ...askedOf(asked),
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
    if (!name || quits.some((x) => nameKey(x.name) === nameKey(name))) continue;
    const since = dateOf(q.since);
    const perDay = costIn(q.perDay);
    quits.push({ name, since: since && since <= today && since > '1950' ? since : null, perDay: perDay > 0 && perDay <= 1000 ? Math.round(perDay * 100) / 100 : null });
  }

  const name = short(typeof code.name === 'string' && code.name.trim() && code.name !== EXAMPLE_NAME ? code.name : 'My plan', 32);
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
      training: { daysPerWeek, split: split ?? splitForProgram(programKey), program: programKey, custom: customProgram, lifts, time: trainTime },
      sleep: readSleep(code.sleep),
      money: readMoney(code.money),
      alterName: readName(code.alterName ?? code.alter),
      why: readWhy(code.why),
      guide: ['support', 'coach'].find((g) => g === String(code.guide ?? '').trim().toLowerCase()) ?? null,
      habits,
      quits,
    },
    warnings,
  };
}

/** Finds the plan code in a text (a PDF's text, or what you pasted, even the whole chat) and checks it. */
export function readPlan(text, options) {
  const said = String(text || '');
  const code = findPlanCode(said);
  if (code && !isExample(code)) return checkPlan(code, options);
  // The prompt itself (still copied from step 1) has the example code in it.
  if (said.includes(EXAMPLE_NOTE)) return { error: 'That’s the prompt, not your plan. Copy the plan code from the AI’s answer, then paste it.' };
  if (code) return checkPlan(code, options);
  if (looksLikePlan(said)) return { error: 'The plan code is there, but it’s cut off or has a mistake in it. Ask the AI for the whole code again, in a code block.', tell: SEND_IT };
  return { error: "Couldn't find the plan code. Ask the AI for the plan code in a code block, then paste it here.", tell: SEND_IT, missing: true };
}
