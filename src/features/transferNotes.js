/**
 * Money sent and received with MB WAY, read from its own words. They get here in two ways, both through the action
 * "Read a transfer" (modules/alter-shortcuts), which keeps them until the app reads them here:
 *   - what you receive comes as a notification ("Recebeu uma transferência de 10€."), and since iOS 27 an automation can hand it over.
 *     It never says who sent it.
 *   - what you send has no notification. A shortcut reads the screen instead, when you tap the back of the iPhone twice: the one that says
 *     it was sent, a transfer opened from the activity page, or the activity page itself, which has every name.
 * Nothing leaves the phone, and the words themselves are forgotten once read.
 *
 * state.money.got = [{ id, day, amount, note, src, acc, back, at }]   what you received; back: it pays you back for something, so the month has it
 *                                                                     to spend again. Without it, it is only money that came in.
 * state.money.ways = [{ app, acc, heard, tapped }]                    the apps that move money (see accountApps.js), the account each is linked
 *                                                                     to, and when a notification and a screen of it last came
 */
import { dayKey, parseDay, shiftDay } from './dates';
import { eur, guessCat } from './money';
import { accountOf, withChanged, withEntries } from './payFrom';
import { parseAmount } from './spendLink';

export const wayOf = (money, app) => (money?.ways || []).find((w) => w.app === app) || null;

const AMOUNT = /(?:€|\beur\b) ?(\d[\d.,]*(?: \d{3})*(?:[.,]\d{1,2})?)|(\d[\d.,]*(?: \d{3})*(?:[.,]\d{1,2})?) ?(?:€|\beur(?:os?)?\b)/gi;
/** A number that isn't what moved. */
const NOT_IT = /(saldo|limite|balance|limit|taxa|custo|comiss\S*|fee)[^\d\n]{0,14}\n?$/i;
const amountOf = (digits) => parseAmount(digits.replace(/[.,]+$/, ''));

function amountIn(text) {
  for (const m of text.matchAll(AMOUNT)) {
    if (NOT_IT.test(text.slice(0, m.index))) continue;
    const n = amountOf(m[1] ?? m[2]);
    if (n) return n;
  }
  return null;
}

const plain = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/** Nothing moved: someone asks, it waits, it isn't sent yet, or it didn't happen. */
const NOTHING = /rever e enviar|valor a enviar|pediu|pedido|solicit|request|codigo|\bcode\b|\bpin\b|recus|cancel|expir|falh|sem sucesso|nao foi possivel|insuficiente|declin|fail|pendente|pending|aguarda|por aceitar|a aceitar|confirme|para autorizar|autorize|relembr|promo|campanha|oferta|ganhe/;
// Checked in this order, on the words without accents.
const RULES = [
  // Under this one there is an advert, and it can say anything.
  ['out', /^enviou \d[\d.,]* ?€ (?:a|ao) /m],
  // Someone said yes to money you asked for: it is here.
  ['in', /aceit\w+ o (?:seu|teu) pedido|pedido de dinheiro aceite|accepted your request/],
  ['nothing', NOTHING],
  // "Enviou 5€ a Ana. Ana já recebeu o dinheiro" is money you sent, and "Ana enviou-lhe 5€" isn't.
  ['out', /^enviou(?!-)\b/m],
  ['in', /enviou[- ](?:lhe|te|para si)|recebeu|recebeste|recebida|devolu|devolvid|reembols|creditad|\breceived\b|sent you|refund/],
  ['out', /enviou|enviaste|enviad|transferiu|transferiste|transferencia|pagou|pagaste|pagamento|\bpago\b|compra|debitad|\bsent\b|\bpaid\b|payment|purchase/],
];
/** "Your transfer to Ana was received" is money you sent, whatever its verb. */
const MINE_TO = /\b(?:sua|tua|your) (?:transferencia|transfer)\b.*\b(?:para|to)\b/;

/** Who or where: what comes after "de", "para", "em"…, up to where the sentence goes on. */
const WHO = {
  in: [/(?:^|[.\n:!] ?)(?:o |a )?([^\n.:!€]{2,40}?) (?:enviou|sent|aceitou|accepted|devolveu)/i, /\b(?:de|do|da|from)\s+(?!€|\d+[.,\d]*\s?(?:€|eur))([^\n,.!€]{2,40})/i],
  out: [
    /^enviou\s[^\n]*€\s(?:a|ao|à)\s([^\n.!]{2,40})/im,
    /^para\n([^\n]{2,40})/im,
    /\b(?:para|to|em|no|na|at)\s+(?:o |a )?(?!€|sua|tua|your|conta\b)([^\n,.!€]{2,40})/i,
    /\b(?:ao|à)\s+([^\n,.!€]{2,40})/i,
  ],
};
const ENDS = /\s+(?:no valor|foi|com|por|de €|através|via|usando|no dia|às|em \d|was|with|for|on|mb ?way).*$/i;
const NO_NAME = /^(?:mb ?way|transfer\S*|dinheiro|money|si|you|recebid\S*|enviad\S*|sua conta|tua conta|conta)$/i;

function nameOf(raw) {
  const name = raw?.replace(ENDS, '').replace(/\s+/g, ' ').trim();
  if (!name || name.length < 2 || NO_NAME.test(name)) return '';
  // A phone number that isn't in your contacts: enough of it to know whose.
  const digits = name.replace(/\D/g, '');
  return digits.length >= 6 ? `…${digits.slice(-3)}` : name.slice(0, 40);
}
const whoIn = (text, way) => WHO[way].reduce((found, re) => found || nameOf(re.exec(text)?.[1]), '');

/** What was written with it, which MB WAY shows between quotes. */
const QUOTED = /(?:^['‘]|["“”„])([^"“”\n]{2,60}?)["“”'’]?$/m;

const textOf = ({ title, message }) => [title, message].map((s) => String(s ?? '').replace(/[\u00a0\u202f]/g, ' ').replace(/\r/g, '').trim()).filter(Boolean).join('\n');

/**
 * What a notification or a screen says happened: { way: 'in' | 'out', amount, who, desc }. null when no money moved.
 * { way: null, amount } when money is in it but not what became of it: only you can say.
 */
export function readNote(x = {}) {
  const text = textOf(x);
  const amount = amountIn(text);
  if (!amount) return null;
  const words = plain(text);
  const way = MINE_TO.test(words) && !NOTHING.test(words) ? 'out' : RULES.find(([, re]) => re.test(words))?.[0];
  if (way === 'nothing') return null;
  return way ? { way, amount, who: whoIn(text, way), desc: QUOTED.exec(text)?.[1] || '' } : { way: null, amount, who: '', text: text.slice(0, 200) };
}

// ---------- Screens ----------

const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

/** "Hoje", "ontem" or "25 dezembro" as a day, the last one there was. null when it is none of them. */
function dayOf(words, today) {
  if (/^hoje$/.test(words)) return today;
  if (/^ontem$/.test(words)) return shiftDay(today, -1);
  const m = /^(\d{1,2})(?: de)? ([a-z]{3,9})(?:(?: de)? (\d{4}))?$/.exec(words);
  const month = m ? MONTHS.indexOf(m[2].slice(0, 3)) + 1 : 0;
  if (!month || m[1] < 1 || m[1] > 31) return null;
  const on = (year) => `${year}-${String(month).padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  const year = Number(today.slice(0, 4));
  return m[3] ? on(m[3]) : on(year) > today ? on(year - 1) : on(year);
}

/**
 * When a transfer opened from the activity page was made ("Enviado hoje às 13:54"): { day, at }. null when it doesn't say. Its hour is on
 * the right, so it can come after everything else. The first one on a screen is the iPhone's own clock.
 */
function momentIn(words, today) {
  const m = /(?:enviado|recebido) (?:a |em )?(hoje|ontem|\d{1,2}(?: de)? [a-z]+(?:(?: de)? \d{4})?)(?=,? as\b|\n|$)/.exec(words);
  const day = m && dayOf(m[1], today);
  if (!day) return null;
  const time = [...words.matchAll(/\b(\d{1,2}):(\d{2})\b/g)].slice(1).pop();
  return { day, at: time ? parseDay(day).getTime() + (Number(time[1]) * 60 + Number(time[2])) * 60000 : undefined };
}

const CARD = /^(enviou|recebeu) dinheiro (?:para|de)\b/;
const SIGNED = /([+\-−–]) ?(\d[\d.,]*) ?€/g;
const SETTLED = /^(?:enviado|recebido)$/;

/**
 * The activity page: every transfer on it, as { way, amount, who, desc, day }. null when it is another screen.
 * The amounts are on the right of each one, so whoever reads the picture can tell them after the whole list.
 */
export function readActivity(text, today) {
  const cards = [];
  const signed = [];
  let day = null;
  for (const line of text.split('\n').map((l) => l.trim()).filter(Boolean)) {
    const words = plain(line);
    const on = dayOf(words, today);
    const head = CARD.exec(words);
    if (on) day = on;
    if (head) cards.push({ way: head[1] === 'enviou' ? 'out' : 'in', day, lines: [], own: [] });
    const card = cards[cards.length - 1];
    const amounts = [...line.matchAll(SIGNED)].map((m) => ({ way: m[1] === '+' ? 'in' : 'out', amount: amountOf(m[2]) }));
    signed.push(...amounts);
    if (!card) continue;
    // Below its last line comes the next one, and that can be a purchase.
    if (!card.settled) card.own.push(...amounts);
    if (SETTLED.test(words)) card.settled = true;
    else if (!on && !head && !amounts.length && !card.settled) card.lines.push(line);
  }
  if (!cards.length) return null;
  const right = (card, a) => a?.amount && a.way === card.way;
  if (!cards.every((c) => c.own.length === 1 && right(c, c.own[0]))) {
    // Not side by side: the first one received goes with the first "+", and so on, if none is missing.
    for (const way of ['in', 'out']) {
      const of = cards.filter((c) => c.way === way);
      const sums = signed.filter((a) => a.way === way);
      of.forEach((c, i) => {
        c.own = of.length === sums.length ? [sums[i]] : [];
      });
    }
  }
  return cards
    .filter((c) => c.day && right(c, c.own[0]) && !c.lines.some((l) => NOTHING.test(plain(l))))
    .map((c) => ({
      way: c.way,
      amount: c.own[0].amount,
      who: c.lines[0] && !QUOTED.test(c.lines[0]) ? nameOf(c.lines[0]) : '',
      desc: c.lines.map((l) => QUOTED.exec(l)?.[1]).find(Boolean) || '',
      day: c.day,
    }));
}

// ---------- What came in ----------

const parse = (json) => {
  try {
    return JSON.parse(json) || {};
  } catch {
    return {};
  }
};

const TWICE_MS = 5000; // Shortcuts can run twice for one notification
const SAME_MS = 3 * 60 * 1000; // a notification and the screen telling you about the same one

/** "Ana" and "Ana Sousa" are the same person when it is the same money a minute apart, and so is one without a name. */
const samePerson = (a, b) => !a || !b || plain(a).split(' ')[0] === plain(b).split(' ')[0];
const isScreen = (x) => String(x.message ?? '').trim().split('\n').length > 4;

/**
 * What came in, split like the payments (readSpends): { ready: [{ id, at, day, way, amount, who, desc }], odd: [{ id, at, day, amount, text }],
 * tried, ids }. `named`: the ones already in the `money` page whose name came now: [{ id, way, who }]. `heard`, `tapped`: when the last
 * notification and the last screen came. `lost`: a screen had no transfer in it.
 */
export function readNotes(list, taken = new Set(), money = null) {
  const all = list.map(parse).filter((x) => x.id && !taken.has(x.id));
  const blank = (x) => !String(x.title ?? '').trim() && !String(x.message ?? '').trim();
  const has = [...(money?.log || []).map((e) => ({ ...e, way: 'out', who: e.note || '' })), ...(money?.got || []).map((e) => ({ ...e, way: 'in', who: e.note || '' }))];
  const ready = [];
  const named = [];
  const odd = [];
  let lost = false;
  const last = (some) => all.filter(some).reduce((n, x) => Math.max(n, x.at || 0), 0);

  const event = (id, note, day, at) => {
    // Two friends paying their €5 of the same dinner are two, and the notification names neither. What has the same name, or gets
    // its name from the other, is the same money told twice.
    const soon = (y) => (y.who || note.who ? SAME_MS : TWICE_MS);
    const twin = [...has.filter((e) => e.src === 'mbway'), ...ready].find(
      (y) => y.way === note.way && y.amount === note.amount && (at && y.at ? Math.abs(at - y.at) < soon(y) : y.day === day) && samePerson(y.who, note.who)
    );
    if (twin) name(twin, note.who);
    else ready.push({ id, at, day, way: note.way, amount: note.amount, who: note.who, desc: note.desc || '' });
  };
  const name = (entry, who) => {
    if (entry.who || !who) return;
    if (!ready.includes(entry)) named.push({ id: entry.id, way: entry.way, who });
    entry.who = who;
  };
  /** The activity page tells what already happened: each one is either here, under its day, or new. */
  const activity = (x, cards, today) => {
    const claimed = new Set();
    cards.forEach((c, i) => {
      const same = (e) => !claimed.has(e) && e.way === c.way && e.amount === c.amount && e.day === c.day;
      const mine = [...has, ...ready];
      // One you typed yourself has a name of your own. A payment with Apple Pay is another thing altogether.
      const found = mine.find((e) => same(e) && e.who && e.src !== 'pay' && samePerson(e.who, c.who)) || mine.find((e) => same(e) && e.src !== 'pay' && (!e.who || e.src !== 'mbway') && !ready.includes(e)) || ready.find((e) => same(e) && !e.who);
      if (found) name(found, c.who);
      else ready.push({ id: `${x.id}-${i}`, at: c.day === today ? x.at : undefined, ...c });
      claimed.add(found || ready[ready.length - 1]);
    });
  };

  all.forEach((x, i) => {
    if (blank(x) || all.slice(0, i).some((y) => y.title === x.title && y.message === x.message && Math.abs(x.at - y.at) < TWICE_MS)) return;
    const today = dayKey(new Date(x.at));
    const screen = isScreen(x);
    const cards = screen ? readActivity(textOf(x), today) : null;
    if (cards) {
      activity(x, cards, today);
      return;
    }
    const note = readNote(x);
    if (!note?.way) {
      if (screen) lost = true;
      else if (note) odd.push({ id: x.id, at: x.at, day: today, amount: note.amount, text: note.text });
      return;
    }
    const moment = (screen && momentIn(plain(textOf(x)), today)) || { day: today, at: x.at };
    event(x.id, note, moment.day, moment.at);
  });
  const waiting = odd.map((x) => x.id);
  return {
    ready,
    named,
    odd,
    lost,
    tried: all.some(blank),
    heard: last((x) => !isScreen(x)),
    tapped: last(isScreen),
    ids: all.map((x) => x.id).filter((id) => !waiting.includes(id)),
  };
}

const BACK_DAYS = 30;
/**
 * Whether money received looks like someone paying you back: what you said last time about the same person, or else only when you
 * paid for something bigger lately. Nobody's share of a dinner is more than the dinner, and €100 from a grandmother isn't one.
 */
export function looksBack(money, { amount, who, day }) {
  const before = who ? (money.got || []).filter((e) => e.note && plain(e.note) === plain(who)).pop() : null;
  if (before) return !!before.back;
  const from = shiftDay(day, -BACK_DAYS);
  return (money.log || []).some((e) => e.amount > amount && e.cat !== 'subs' && e.day >= from && e.day <= day);
}

/** The money page with them in it (see readNotes): sent ones are spends, received ones go to what you got. */
export function withTransfers(state, { ready = [], named = [], heard = 0, tapped = 0 }, app = 'mbway') {
  if (!ready.length && !named.length && !heard && !tapped) return {};
  const way = wayOf(state.money, app);
  const acc = accountOf(state.money, way?.acc)?.id;
  const base = ({ id, at, day, amount, who }) => ({ id, ...(at ? { at } : {}), day, amount, src: app, ...(who ? { note: who } : {}), ...(acc ? { acc } : {}) });
  // "cinema" says more about it than who it went to.
  const catOf = ({ who, desc }) => [desc, who].map((name) => guessCat(state, name)).find((c) => c !== 'other') || 'other';
  const out = ready.filter((x) => x.way === 'out').map((x) => ({ ...base(x), cat: catOf(x) }));
  let money = withEntries(state.money, 'log', out);
  const got = ready.filter((x) => x.way === 'in').map((x) => ({ ...base(x), ...(looksBack(money, x) ? { back: true } : {}) }));
  money = withEntries(money, 'got', got);
  for (const n of named) money = withChanged(money, n.way === 'out' ? 'log' : 'got', n.id, { note: n.who });
  const noSpend = { ...money.noSpend };
  for (const e of out) delete noSpend[e.day];
  const seen = (w) => ({ ...w, heard: Math.max(w.heard || 0, heard), tapped: Math.max(w.tapped || 0, tapped) });
  const ways = way ? money.ways.map((w) => (w.app === app ? seen(w) : w)) : [...(money.ways || []), seen({ app, acc: null })];
  return { money: { ...money, noSpend, ways } };
}

/** What the app says when they come in: "🤝 €15 from Ana", or what they add up to. '' when there is nothing to tell. */
export function transfersSaid({ ready, named = [], tapped, tried, lost }) {
  const sum = (way) => ready.reduce((n, x) => (x.way === way ? n + x.amount : n), 0);
  if (ready.length > 1) return `${ready.length} transfers logged: ${[sum('in') && `+${eur(sum('in'))}`, sum('out') && `−${eur(sum('out'))}`].filter(Boolean).join(', ')}`;
  if (ready.length) {
    const [{ way, amount, who }] = ready;
    return way === 'in' ? `🤝 +${eur(amount)}${who ? ` from ${who}` : ''}` : `📤 ${eur(amount)} sent${who ? ` to ${who}` : ''}`;
  }
  if (named.length) return `✓ MB WAY: ${named.length === 1 ? 'one name' : `${named.length} names`} filled in`;
  if (lost) return 'No transfer on that screen. Try the one with the paper plane.';
  if (tapped) return '✓ MB WAY is up to date';
  return tried ? '✓ The shortcut works. There was no transfer in it this time.' : '';
}

/** What an app moved in a month: { sent, got, list } with the newest first. */
export function movedIn(money, app, month) {
  const of = (list, way) => (money?.[list] || []).filter((e) => e.src === app && e.day.startsWith(month)).map((e) => ({ ...e, way }));
  const list = [...of('log', 'out'), ...of('got', 'in')].map((e, i) => ({ e, i })).sort((a, b) => (a.e.day === b.e.day ? (b.e.at || 0) - (a.e.at || 0) || b.i - a.i : a.e.day < b.e.day ? 1 : -1)).map((x) => x.e);
  const sum = (way) => Math.round(list.reduce((n, e) => (e.way === way ? n + e.amount : n), 0) * 100) / 100;
  return { sent: sum('out'), got: sum('in'), list };
}
