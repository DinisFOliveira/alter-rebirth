/** Barcodes on food (EAN-13, EAN-8, UPC): cleaning, the check digit and the other ways to write one. */

export const cleanCode = (s) => String(s ?? '').replace(/\D/g, '');

/** An EAN-8, UPC-A, EAN-13 or GTIN-14 whose check digit is right (so a misread is not looked up). */
export function validCode(code) {
  const c = cleanCode(code);
  if (!/^(\d{8}|\d{12,14})$/.test(c)) return false;
  const digits = c.split('').map(Number);
  const check = digits.pop();
  const sum = digits.reverse().reduce((n, d, i) => n + d * (i % 2 === 0 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10 === check;
}

/** The same code written the other ways shops and scanners use (UPC-A with or without a leading 0). */
export function codeVariants(code) {
  const c = cleanCode(code);
  const out = [c];
  if (c.length === 12) out.push(`0${c}`);
  if ((c.length === 13 || c.length === 14) && c.startsWith('0')) out.push(c.slice(1));
  return out;
}

/** Registered with GS1 Portugal (560…): almost always a Portuguese brand or shop. */
export const isPortugueseCode = (code) => /^560\d{10}$/.test(cleanCode(code));
