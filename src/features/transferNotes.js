/**
 * Money sent and received with MB WAY, read from its notifications. Since iOS 27 an automation can run when an app's
 * notification arrives and hand its words to the action "Read a transfer" (modules/alter-shortcuts), which keeps them until the app
 * reads them here. Nothing leaves the phone, and the words themselves are forgotten once read.
 *
 * state.money.got = [{ id, day, amount, note, src, acc, back, at }]   what you received; back: it pays you back for something, so the month has it
 *                                                                     to spend again. Without it, it is only money that came in.
 * state.money.ways = [{ app, acc, heard }]                            the apps that move money (see accountApps.js), the account each is
 *                                                                     linked to, and when its automation last ran
 */
import { dayKey } from './dates';
import { eur, guessCat } from './money';
import { accountOf, withEntries } from './payFrom';
import { parseAmount } from './spendLink';

export const wayOf = (money, app) => (money?.ways || []).find((w) => w.app === app) || null;

const AMOUNT = /(?:€|\beur\b)\s?(\d[\d.,]*(?:\s\d{3})*(?:[.,]\d{1,2})?)|(\d[\d.,]*(?:\s\d{3})*(?:[.,]\d{1,2})?)\s?(?:€|\beur(?:os?)?\b)/gi;
/** A number that isn't what moved. */
const NOT_IT = /(saldo|limite|balance|limit|taxa|comiss\S*|fee)\D{0,14}$/i;

function amountIn(text) {
  for (const m of text.matchAll(AMOUNT)) {
    if (NOT_IT.test(text.slice(0, m.index))) continue;
    const n = parseAmount((m[1] ?? m[2]).replace(/[.,]+$/, ''));
    if (n) return n;
  }
  return null;
}

const plain = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

// Checked in this order, on the words without accents.
const RULES = [
  // Someone said yes to money you asked for: it is here.
  ['in', /aceit\w+ o (?:seu|teu) pedido|pedido de dinheiro aceite|accepted your request/],
  // Nothing moved: someone asks, it waits, or it didn't happen.
  ['nothing', /pediu|pedido|solicit|request|codigo|\bcode\b|\bpin\b|recus|cancel|expir|falh|sem sucesso|nao foi possivel|insuficiente|declin|fail|pendente|pending|aguarda|por aceitar|a aceitar|confirme|para autorizar|autorize|relembr|promo|campanha|oferta|ganhe/],
  ['in', /enviou[- ](?:lhe|te|para si)|recebeu|recebeste|recebida|devolu|devolvid|reembols|creditad|\breceived\b|sent you|refund/],
  ['out', /enviou|enviaste|enviad|transferiu|transferiste|transferencia|pagou|pagaste|pagamento|\bpago\b|compra|debitad|\bsent\b|\bpaid\b|payment|purchase/],
];
/** "Your transfer to Ana was received" is money you sent, whatever its verb. */
const MINE_TO = /\b(?:sua|tua|your) (?:transferencia|transfer)\b.*\b(?:para|to)\b/;

/** Who or where: what comes after "de", "para", "em"…, up to where the sentence goes on. */
const WHO = {
  in: [/(?:^|[.\n:!] ?)(?:o |a )?([^\n.:!€]{2,40}?) (?:enviou|sent|aceitou|accepted|devolveu)/i, /\b(?:de|do|da|from)\s+(?!€|\d+[.,\d]*\s?(?:€|eur))([^\n,.!€]{2,40})/i],
  out: [/\b(?:para|to|em|no|na|at)\s+(?:o |a )?(?!€|sua|tua|your)([^\n,.!€]{2,40})/i, /\b(?:ao|à)\s+([^\n,.!€]{2,40})/i],
};
const ENDS = /\s+(?:no valor|foi|com|por|de €|através|via|usando|no dia|às|em \d|was|with|for|on|mb ?way).*$/i;
const NO_NAME = /^(?:mb ?way|transfer\S*|dinheiro|money|si|you|recebid\S*|enviad\S*|sua conta|tua conta)$/i;

function whoIn(text, way) {
  for (const re of WHO[way]) {
    const name = re.exec(text)?.[1]?.replace(ENDS, '').replace(/\s+/g, ' ').trim();
    if (!name || name.length < 2 || NO_NAME.test(name)) continue;
    // A phone number that isn't in your contacts: enough of it to know whose.
    const digits = name.replace(/\D/g, '');
    if (digits.length >= 6) return `…${digits.slice(-3)}`;
    return name.slice(0, 40);
  }
  return '';
}

/**
 * What a notification says happened: { way: 'in' | 'out', amount, who }. null when no money moved. { way: null, amount } when money is in it
 * but not what became of it: only you can say.
 */
export function readNote({ title, message } = {}) {
  const text = [title, message].map((s) => String(s ?? '').replace(/[\u00a0\u202f]/g, ' ').trim()).filter(Boolean).join('\n');
  const amount = amountIn(text);
  if (!amount) return null;
  const words = plain(text);
  const way = MINE_TO.test(words) && !RULES[1][1].test(words) ? 'out' : RULES.find(([, re]) => re.test(words))?.[0];
  if (way === 'nothing') return null;
  return way ? { way, amount, who: whoIn(text, way) } : { way: null, amount, who: '', text: text.slice(0, 200) };
}

const parse = (json) => {
  try {
    return JSON.parse(json) || {};
  } catch {
    return {};
  }
};

const TWICE_MS = 20000; // Shortcuts can run twice for one notification
const SAME_MS = 3 * 60 * 1000; // MB WAY and the bank telling you about the same one

/** "Ana" and "Ana Sousa" are the same person when it is the same money a minute apart, and so is one without a name. */
const samePerson = (a, b) => !a || !b || plain(a).split(' ')[0] === plain(b).split(' ')[0];

/**
 * What came in, split like the payments (readSpends): { ready: [{ id, at, day, way, amount, who }], odd: [{ id, at, day, amount, text }],
 * tried, ids }. `had`: what is in the log already.
 */
export function readNotes(list, taken = new Set(), money = null) {
  const all = list.map(parse).filter((x) => x.id && !taken.has(x.id));
  const blank = (x) => !String(x.title ?? '').trim() && !String(x.message ?? '').trim();
  const known = [...(money?.log || []).map((e) => ({ ...e, way: 'out' })), ...(money?.got || []).map((e) => ({ ...e, way: 'in' }))]
    .filter((e) => e.src === 'mbway' && e.at)
    .map((e) => ({ at: e.at, way: e.way, amount: e.amount, who: e.note || '' }));
  const ready = [];
  const odd = [];
  all.forEach((x, i) => {
    if (blank(x) || all.slice(0, i).some((y) => y.title === x.title && y.message === x.message && Math.abs(x.at - y.at) < TWICE_MS)) return;
    const note = readNote(x);
    if (!note) return;
    const day = dayKey(new Date(x.at));
    if (!note.way) {
      odd.push({ id: x.id, at: x.at, day, amount: note.amount, text: note.text });
      return;
    }
    // Two friends sending the same €5 a minute apart are two. The same friend, or one without a name, is the same money told twice.
    const twin = [...known, ...ready].some((y) => y.way === note.way && y.amount === note.amount && Math.abs(x.at - y.at) < SAME_MS && samePerson(y.who, note.who));
    if (!twin) ready.push({ id: x.id, at: x.at, day, way: note.way, amount: note.amount, who: note.who });
  });
  const waiting = odd.map((x) => x.id);
  return { ready, odd, tried: all.some(blank), heard: all.reduce((n, x) => Math.max(n, x.at || 0), 0), ids: all.map((x) => x.id).filter((id) => !waiting.includes(id)) };
}

/** The money page with them in it: sent ones are spends, received ones pay you back until you say otherwise. */
export function withTransfers(state, ready, heard = 0, app = 'mbway') {
  if (!ready.length && !heard) return {};
  const way = wayOf(state.money, app);
  const acc = accountOf(state.money, way?.acc)?.id;
  const base = ({ id, at, day, amount, who }) => ({ id, at, day, amount, src: app, ...(who ? { note: who } : {}), ...(acc ? { acc } : {}) });
  const out = ready.filter((x) => x.way === 'out').map((x) => ({ ...base(x), cat: guessCat(state, x.who) }));
  const got = ready.filter((x) => x.way === 'in').map((x) => ({ ...base(x), back: true }));
  let money = withEntries(withEntries(state.money, 'log', out), 'got', got);
  const noSpend = { ...money.noSpend };
  for (const e of out) delete noSpend[e.day];
  const ways = way ? money.ways.map((w) => (w.app === app ? { ...w, heard: Math.max(w.heard || 0, heard) } : w)) : [...(money.ways || []), { app, acc: null, heard }];
  return { money: { ...money, noSpend, ways } };
}

/** What the app says when they come in: "🤝 €15 from Ana", or what they add up to. */
export function transfersSaid(ready) {
  const sum = (way) => ready.reduce((n, x) => (x.way === way ? n + x.amount : n), 0);
  if (ready.length > 1) return `${ready.length} transfers logged: ${[sum('in') && `+${eur(sum('in'))}`, sum('out') && `−${eur(sum('out'))}`].filter(Boolean).join(', ')}`;
  const [{ way, amount, who }] = ready;
  return way === 'in' ? `🤝 +${eur(amount)}${who ? ` from ${who}` : ''}` : `📤 ${eur(amount)} sent${who ? ` to ${who}` : ''}`;
}

/** What an app moved in a month: { sent, got, list } with the newest first. */
export function movedIn(money, app, month) {
  const of = (list, way) => (money?.[list] || []).filter((e) => e.src === app && e.day.startsWith(month)).map((e) => ({ ...e, way }));
  const list = [...of('log', 'out'), ...of('got', 'in')].map((e, i) => ({ e, i })).sort((a, b) => (a.e.day === b.e.day ? (b.e.at || 0) - (a.e.at || 0) || b.i - a.i : a.e.day < b.e.day ? 1 : -1)).map((x) => x.e);
  const sum = (way) => Math.round(list.reduce((n, e) => (e.way === way ? n + e.amount : n), 0) * 100) / 100;
  return { sent: sum('out'), got: sum('in'), list };
}
