/** The most a tip can have: what the editor lets you type, and nothing you paste is cut before it. */
export const LONGEST = { name: 60, text: 12000 };
const MANY = 100;
const EMOJI = /(?:[\u2190-\u21FF\u2300-\u27BF\u2B00-\u2BFF]|[\uD83C-\uD83E][\uDC00-\uDFFF])[\uFE0F\u200D]*/.source;
// What a line of a list begins with: a bullet, a number ("1.", "2)", "3º", "#4", "5 -", 6️⃣), a letter ("a)"), a box or an emoji.
const MARK = new RegExp(
  `^(?:(?:[-*+•·▪●○■□‣⁃◦–—►▶]\\s+|[-*•●–—>](?=[A-Za-zÀ-ɏ])|•)(?:\\[[ xX]?\\]\\s*)?|\\[[ xX]?\\]\\s+|#?\\d{1,2}(?:[.):]\\s+|[.)](?=[A-Za-zÀ-ɏ])|\\.?[ºª]\\s+|\\s+[-–—]\\s+(?=[A-Za-zÀ-ɏ]))|#\\d{1,2}\\s+|(?:[Ss]tep|STEP|[Pp]asso|PASSO)\\s*\\d{1,2}\\s*[-.:)–—]\\s*|[a-z]\\)\\s+|\\d\\uFE0F?\\u20E3\\s*|(?:${EMOJI})+\\s*)`
);
const COUNTED = /^(?:#?\d|step|passo)/i;
const NO = /^(?:❌|✖|✗|✘|🚫|⛔)\uFE0F?/;
const EMOJIS = new RegExp(EMOJI, 'g');
// "Name: text", "Name - text", "Name -> text", "Name = text" and "Name | text". An hour or a range in the name doesn't end it.
const NAMED = /^((?:\d[:–—](?=\d)|[^:–—|]){2,60}?)(?:\s*:\s+|\s+[-–—=|]\s+|\s*(?:[-=]>|→|➡\uFE0F?)\s*|\t+)(.+)$/;
const SENTENCE_END = /[.!?](?:\s|$)/;
/** The parts of a page as people write them. */
const PARTS = { am: 'morning', manha: 'morning', pm: 'night', evening: 'night', noite: 'night' };
const DONT = /^(?:don'?ts?|do not|avoid|what to avoid|things to avoid|leave out|skip|stop doing|nao|nao fazer|evitar|que evitar|(?:what )?not to do|mistakes(?: to avoid)?)$/;
const NEGATIVE = /^(?:no|not|don['’]?t|never|avoid|stop|quit|não|nunca|evitar|sem|parar)\b/i;
// What people say goodbye with, under a list.
const BYE = /^(?:hope (?:this|it|that) help|good luck|thanks for reading|let me know|that['’]?s (?:it|all)\b|edit:|source:|espero que ajude|boa sorte)/i;

const capital = (s) => (/^https?:/.test(s) ? s : s.charAt(0).toUpperCase() + s.slice(1));
/** A title without what changes from one person to the next: "🌞 My morning routine:" and "Rotina da manhã" are both morning. */
const bare = (s) =>
  s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(EMOJIS, ' ').replace(/’/g, "'").replace(/[^a-z' ]/g, ' ').replace(/\b(?:my|the|in|routine|skincare routine|rotina|skincare|de|da|a|o)\b/g, ' ').replace(/\s+/g, ' ').trim();
/** A line shouted in capitals is a title. */
const shouted = (s) => s.length <= LONGEST.name && /[A-ZÀ-Þ]{3}/.test(s) && s === s.toUpperCase() && !SENTENCE_END.test(s);
const calm = (s) => (shouted(s) && s.length > 3 ? capital(s.toLowerCase()).replace(/\b(?:spf|uv|aha|bha|hiit|dha|epa|rem|[bcdk]\d{0,2})\b/gi, (x) => x.toUpperCase()) : capital(s));

/** A line that has no name of its own: what it says first is the name. */
function named(line) {
  const [, first, more] = /^(.{8,60}?)[.!?]+\s+(?=[A-ZÀ-Þ"“(])(.+)$/.exec(line) || [];
  if (first) return { name: capital(first), text: capital(more) };
  if (line.length <= LONGEST.name) return { name: capital(line.replace(/[.;,]$/, '')), text: '' };
  const [, name, text] = /^(.{8,60}?)[.,;]\s+(.+)$/.exec(line) || [];
  return name ? { name: capital(name), text: capital(text) } : { name: capital(`${line.slice(0, LONGEST.name - 4).replace(/\s+\S*$/, '')}…`), text: line };
}

/** Some places lose the line breaks: "1. Sleep 2. Water 3. Gym" and "• Sleep • Water" in one line are a list too. */
function split(text) {
  return text.split(/\r?\n/).flatMap((line) => {
    let n = 0;
    const lines = line.replace(/(^|\s)(\d{1,2})([.)]\s+)(?=[A-Za-zÀ-ɏ])/g, (all, gap, number, dot) => (Number(number) === n + 1 ? `${++n && gap ? '\n' : ''}${number}${dot}` : all));
    // "r/Skincare • 3h ago" isn't one: the dots begin the line, or come after a colon.
    const dots = /^\s*•|:\s+•/.test(line);
    const all = n > 2 ? lines : line;
    return (dots ? all.replace(/(\S)\s+•\s*(?=\S)/g, '$1\n• ') : all).split('\n');
  });
}

/**
 * A list copied from somewhere, as tips: [{ name, text, part? }]. One per line, "Cleanser: gentle, twice a day" with or without
 * bullets, numbers, emojis and bold, or only "- gentle cleanser" with them. A line that is neither goes on with the one before,
 * and so does what is further in. One line over the list is only its title. A title that is one of the page's `parts` (or AM,
 * PM, Avoid) says where the ones under it go, and any other is left out; but with plain text under it, it is the name of a tip.
 * What the list says not to do, on a page with no part for it, keeps a cross. Null when it isn't a list, so what you just
 * write stays one tip.
 */
export function tipsIn(pasted, parts = []) {
  const out = [];
  let part; // the title we are under
  let not = false; // under "Avoid"
  let title = null; // a line that was only "Cleanser:", until the next one says if it is a name or a title
  let edge = 0; // how far in the last tip was; after a title nothing is further in
  let counted = false; // it had a number, so the bullets under it are about it
  let about = false; // there were bullets under a number, or numbers in headings
  let plainList = false; // under AM or PM, a list with no marks at all
  let opened = false; // the line over the list, which isn't one of it
  const leave = parts.find((p) => DONT.test(p.toLowerCase()));
  const add = (tip, far, crossed = false) => {
    const wrong = (crossed || not) && !(crossed && NEGATIVE.test(tip.name));
    const at = wrong ? leave : part;
    const name = wrong && !leave && !NEGATIVE.test(tip.name) ? `❌ ${tip.name}` : tip.name;
    out.push({ ...tip, name: name.slice(0, LONGEST.name), ...(at ? { part: at } : {}) });
    edge = far;
    title = null;
  };
  const lines = split(String(pasted || ''));
  const markedAt = (i) => MARK.test((lines[i] ?? '').trim());
  const lastMarked = lines.reduce((at, _, i) => (markedAt(i) ? i : at), -1);
  let gap = true; // an empty line, or none, over this one
  for (const [i, raw] of lines.entries()) {
    const far = /^\s*/.exec(raw)[0].replace(/\t/g, '    ').length;
    const heading = /^\s*#+\s/.test(raw);
    const whole = raw.trim().replace(/^#+\s+/, '').replace(/^>\s+/, '');
    const bold = /^(?:\*\*|__)[^*]+(?:\*\*|__)$/.test(whole);
    const plain = whole.replace(/\*\*|__|`/g, '').replace(/(^|\s)\*(\S[^*]*?)\*(?=$|[\s:.,])/g, '$1$2').trim();
    const line = plain.replace(MARK, '').trim();
    if (!line) {
      if (!plain) gap = true;
      continue;
    }
    const over = gap;
    gap = false;
    const marked = line !== plain;
    const crossed = NO.test(plain);
    const last = out[out.length - 1];
    if (last && over && i > lastMarked && BYE.test(line)) break;
    const word = line.length <= LONGEST.name && !NAMED.test(line) ? bare(line) : '';
    const dont = DONT.test(word);
    const time = PARTS[word];
    const known = word && parts.find((p) => bare(p) === (time ?? word));
    // "Hair" between two lists is the title of the second.
    const between = !marked && over && last && line.length <= 40 && !SENTENCE_END.test(line) && !NAMED.test(line) && markedAt(i + 1);
    if (known || dont || time || /^dos?$/.test(word) || between || (heading && !marked && markedAt(i + 1))) {
      part = known || undefined;
      not = dont;
      title = null;
      counted = false;
      edge = Infinity;
      plainList = !!(known || dont || time);
      continue;
    }
    if (!marked && line.length <= LONGEST.name && (line.endsWith(':') || heading || bold || shouted(line)) && !NAMED.test(line)) {
      title = { name: calm(line.replace(/\s*[:.]$/, '')), far };
      continue;
    }
    // Under a name of its own line: "Cleanser:", and then what it is.
    if (title && (!marked || far > title.far)) {
      const { name, far: from } = title;
      add({ name, text: capital(line) }, from);
      plainList = false;
      continue;
    }
    if (title) {
      part = undefined;
      not = false;
      counted = false;
      edge = Infinity;
    }
    // "### 1. Sleep" and "**1. Sleep**" are names, and what follows is about them.
    const head = marked && (heading || bold);
    // After an empty line, bullets under the last number are a list of their own, unless the others had theirs.
    const apart = over && !about && !lines.slice(i).some((l) => COUNTED.test(l.trim()));
    const under = counted && !COUNTED.test(plain) && !apart;
    if (last && marked && !head && (far > edge || under)) {
      about = about || under;
      last.text += `${last.text ? '\n' : ''}${line}`;
      continue;
    }
    counted = marked && COUNTED.test(plain);
    about = about || head;
    const [, name, text] = NAMED.exec(line) || [];
    if (name && !SENTENCE_END.test(name)) add({ name: calm(name.trim()), text: capital(text.trim()) }, far, crossed);
    else if (marked) {
      add(named(line), head ? -1 : far, crossed);
      plainList = false;
    } else if (plainList && line.length <= LONGEST.name) add(named(line), far);
    else if (last) last.text += `${last.text ? '\n' : ''}${line}`;
    else if (opened || line.length > 80) return null;
    else opened = true;
  }
  return out.length > 1 && out.length <= MANY ? out.map((t) => ({ ...t, text: t.text.slice(0, LONGEST.text) })) : null;
}
