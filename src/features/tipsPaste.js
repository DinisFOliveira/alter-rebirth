const LONGEST = { name: 60, text: 600 }; // as in the editor
const MANY = 100;
// What a line of a list begins with.
const MARK = /^(?:(?:[-*•·▪◦–—►▶→✓✔✅☑➡⭐]|🔹|🔸|👉)+\uFE0F?|\d{1,2}[.)])\s+/;
const NAMED = /^([^:–—]{2,60}?)(?:\s*:\s+|\s+[-–—]\s+)(.+)$/;
/** The parts of a page as people write them. */
const PARTS = { am: 'Morning', pm: 'Night', evening: 'Night' };

const capital = (s) => s.charAt(0).toUpperCase() + s.slice(1);

/** A line that has no name of its own: what it says first is the name. */
function named(line) {
  if (line.length <= LONGEST.name) return { name: capital(line.replace(/[.;,]$/, '')), text: '' };
  const [, name, text] = /^(.{8,60}?)[.,;]\s+(.+)$/.exec(line) || [];
  return name ? { name: capital(name), text: capital(text) } : { name: capital(`${line.slice(0, LONGEST.name - 4).replace(/\s+\S*$/, '')}…`), text: line };
}

/**
 * A list copied from somewhere, as tips: [{ name, text, part? }]. One per line, "Cleanser: gentle, twice a day" with or without
 * bullets, numbers and bold, or only "- gentle cleanser" with them. A line that is neither goes on with the one before, and
 * so does what is further in. One line over the list is only its title. A title that is one of the page's `parts` (or AM, PM) says where the ones under it go, and any
 * other is left out. Null when it isn't a list, so what you just write stays one tip.
 */
export function tipsIn(pasted, parts = []) {
  const out = [];
  let part; // the title we are under
  let title = null; // a line that was only "Cleanser:", until the next one says if it is a name or a title
  let edge = 0; // how far in the last tip was
  let bare = false; // under AM or PM, a list with no marks at all
  let opened = false; // the line over the list, which isn't one of it
  const add = (tip, far) => {
    out.push(part ? { ...tip, part } : tip);
    edge = far;
    title = null;
  };
  for (const raw of String(pasted || '').split(/\r?\n/)) {
    const far = /^\s*/.exec(raw)[0].replace(/\t/g, '    ').length;
    const plain = raw.trim().replace(/^#+\s*/, '').replace(/\*\*|__/g, '').trim();
    const line = plain.replace(MARK, '').trim();
    if (!line) continue;
    const marked = line !== plain;
    const word = line.replace(/\s*:$/, '').replace(/\s+routine$/i, '').toLowerCase();
    const known = parts.find((p) => p.toLowerCase() === (PARTS[word] ?? word).toLowerCase());
    if (known || /^\s*#/.test(raw)) {
      part = known;
      title = null;
      bare = !!known;
      continue;
    }
    if (!marked && line.length <= LONGEST.name && line.endsWith(':')) {
      title = { name: capital(line.slice(0, -1).trim()), far };
      continue;
    }
    // Under a name of its own line: "Cleanser:", and then what it is.
    if (title && (!marked || far > title.far)) {
      const { name, far: from } = title;
      add({ name, text: capital(line) }, from);
      continue;
    }
    if (title) part = undefined;
    const last = out[out.length - 1];
    if (last && marked && far > edge) {
      last.text += `${last.text ? '\n' : ''}${line}`;
      continue;
    }
    const [, name, text] = NAMED.exec(line) || [];
    if (name && !/[.!?]/.test(name)) add({ name: capital(name.trim()).slice(0, LONGEST.name), text: capital(text.trim()) }, far);
    else if (marked) {
      add(named(line), far);
      bare = false;
    } else if (bare && line.length <= LONGEST.name) add(named(line), far);
    else if (last) last.text += `${last.text ? '\n' : ''}${line}`;
    else if (opened || line.length > 80) return null;
    else opened = true;
  }
  return out.length > 1 && out.length <= MANY ? out.map((t) => ({ ...t, text: t.text.slice(0, LONGEST.text) })) : null;
}
