const LONGEST = { name: 60, text: 600 }; // as in the editor
const MANY = 40;
const capital = (s) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * A list copied from somewhere ("Cleanser: gentle, twice a day", one per line, with or without bullets, numbers and bold), as
 * tips: [{ name, text }]. Null when it isn't one, so what you just write stays one tip. A line without a name of its own goes
 * on with the one before.
 */
export function tipsIn(pasted) {
  const lines = String(pasted || '')
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*(?:[-*•·▪◦–—]+|\d{1,2}[.)])\s+/, '').replace(/\*\*|__/g, '').trim())
    .filter(Boolean);
  const out = [];
  for (const line of lines) {
    const [, name, text] = /^([^:–—]{2,60}?)(?:\s*:\s+|\s+[-–—]\s+)(.+)$/.exec(line) || [];
    if (name && !/[.!?]/.test(name)) out.push({ name: capital(name.trim()).slice(0, LONGEST.name), text: capital(text.trim()) });
    else if (out.length) out[out.length - 1].text += `\n${line}`;
    else return null;
  }
  return out.length > 1 && out.length <= MANY ? out.map((t) => ({ ...t, text: t.text.slice(0, LONGEST.text) })) : null;
}
