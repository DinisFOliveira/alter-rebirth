/** An SVG path ("M0 0 C1 2 …") as lists of points, one for each line it draws, to measure drawings without painting them. */
const NUMBER_OR_LETTER = /[a-zA-Z]|-?\d*\.?\d+(?:e-?\d+)?/g;
const radians = (degrees) => (degrees * Math.PI) / 180;

/** The points of an elliptical arc, by the formulas in the SVG specification (F.6.5). */
function arc(from, [rxGiven, ryGiven, rotation, large, sweep], to) {
  let rx = Math.abs(rxGiven);
  let ry = Math.abs(ryGiven);
  if (!rx || !ry || (from[0] === to[0] && from[1] === to[1])) return [to];
  const cos = Math.cos(radians(rotation));
  const sin = Math.sin(radians(rotation));
  const halfX = (from[0] - to[0]) / 2;
  const halfY = (from[1] - to[1]) / 2;
  const x = cos * halfX + sin * halfY;
  const y = -sin * halfX + cos * halfY;
  const tooSmall = (x / rx) ** 2 + (y / ry) ** 2;
  if (tooSmall > 1) {
    rx *= Math.sqrt(tooSmall);
    ry *= Math.sqrt(tooSmall);
  }
  const across = (rx * y) ** 2 + (ry * x) ** 2;
  const reach = Math.sqrt(Math.max(0, ((rx * ry) ** 2 - across) / across)) * (large === sweep ? -1 : 1);
  const middle = [(reach * rx * y) / ry, (-reach * ry * x) / rx];
  const centre = [
    cos * middle[0] - sin * middle[1] + (from[0] + to[0]) / 2,
    sin * middle[0] + cos * middle[1] + (from[1] + to[1]) / 2,
  ];
  const start = Math.atan2((y - middle[1]) / ry, (x - middle[0]) / rx);
  let turn = Math.atan2((-y - middle[1]) / ry, (-x - middle[0]) / rx) - start;
  if (sweep && turn < 0) turn += 2 * Math.PI;
  if (!sweep && turn > 0) turn -= 2 * Math.PI;
  const steps = Math.max(4, Math.ceil(Math.abs(turn) / 0.3));
  return Array.from({ length: steps }, (_, i) => {
    const angle = start + (turn * (i + 1)) / steps;
    const along = rx * Math.cos(angle);
    const up = ry * Math.sin(angle);
    return [centre[0] + along * cos - up * sin, centre[1] + along * sin + up * cos];
  });
}

/** The points of a curve pulled by one handle (Q) or two (C). */
const curve = ([a, b, c, d], steps) =>
  Array.from({ length: steps }, (_, i) => {
    const t = (i + 1) / steps;
    const u = 1 - t;
    const [wa, wb, wc, wd] = d ? [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t] : [u * u, 2 * u * t, t * t, 0];
    const at = (k) => wa * a[k] + wb * b[k] + wc * c[k] + (d ? wd * d[k] : 0);
    return [at(0), at(1)];
  });

function linesOf(path) {
  const parts = path.match(NUMBER_OR_LETTER) || [];
  const lines = [];
  let line = null;
  let at = [0, 0];
  let start = [0, 0];
  let handle = [0, 0];
  let command = '';
  let i = 0;
  const number = () => Number(parts[i++]);
  while (i < parts.length) {
    if (/[a-zA-Z]/.test(parts[i])) command = parts[i++];
    const from = at;
    const relative = command === command.toLowerCase();
    const point = () => [number() + (relative ? from[0] : 0), number() + (relative ? from[1] : 0)];
    const kind = command.toUpperCase();
    if (kind === 'M') {
      at = start = point();
      lines.push((line = [at]));
      command = relative ? 'l' : 'L';
    } else if (kind === 'Z') {
      at = start;
      line = null;
    } else {
      if (!line) lines.push((line = [at]));
      let points;
      if (kind === 'L') points = [point()];
      else if (kind === 'H') points = [[number() + (relative ? from[0] : 0), from[1]]];
      else if (kind === 'V') points = [[from[0], number() + (relative ? from[1] : 0)]];
      else if (kind === 'C') points = curve([from, point(), point(), point()], 12);
      else if (kind === 'A') points = arc(from, [number(), number(), number(), number(), number()], point());
      else if (kind === 'Q' || kind === 'T') {
        handle = kind === 'Q' ? point() : [2 * from[0] - handle[0], 2 * from[1] - handle[1]];
        points = curve([from, handle, point()], 10);
      } else throw new Error(`the command ${command} of ${path.slice(0, 60)}`);
      line.push(...points);
      at = points.at(-1);
    }
    if (kind !== 'Q' && kind !== 'T') handle = at;
  }
  return lines;
}

module.exports = { linesOf };
