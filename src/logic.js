// Pure math and layout for the Stern-Brocot matrix tree.
// No DOM access here, so everything is unit-testable and app.js stays thin.
//
// A matrix is a flat array [a, b, c, d] meaning [[a, b], [c, d]].
// Its columns are (right bound, left bound), so the root is the identity and
// the node's rational is the sum of the two columns: (a + b) / (c + d).
//
// A path is a string of moves: 'L' and 'R' are the generators, 'l' and 'r' their inverses
// (R⁻¹ is 'r'). A box on screen is identified by its path from the center, so the box
// reached by L then R⁻¹ is always 'Lr', wherever the center is.

export const IDENTITY = [1, 0, 0, 1];

export function multiply([a, b, c, d], [e, f, g, h]) {
  return [a * e + b * g, a * f + b * h, c * e + d * g, c * f + d * h];
}

export const determinant = ([a, b, c, d]) => a * d - b * c;

// Each generator also says where its box is drawn relative to its parent
// (dx, dy: -1 left / +1 right, -1 up / +1 down). Every inverse points the opposite way from
// its generator, so the one slot a box never uses (the move that would undo the step it
// arrived by) always faces its parent.
export const GENERATORS = [
  { key: 'L', matrix: [1, 0, 1, 1],  dx: -1, dy:  1 },
  { key: 'R', matrix: [1, 1, 0, 1],  dx:  1, dy:  1 },
  { key: 'l', matrix: [1, 0, -1, 1], dx:  1, dy: -1 },
  { key: 'r', matrix: [1, -1, 0, 1], dx: -1, dy: -1 },
];

const GENERATOR_BY_KEY = Object.fromEntries(GENERATORS.map((g) => [g.key, g]));

// A move's inverse is the same letter in the other case: L ↔ l, R ↔ r.
const inverseKey = (key) => (key === key.toUpperCase() ? key.toLowerCase() : key.toUpperCase());

// Appends one move to a path, cancelling it against the last move when they are inverses.
export function extend(path, key) {
  return path.endsWith(inverseKey(key)) ? path.slice(0, -1) : path + key;
}

export function matrixOfPath(path) {
  return [...path].reduce((m, key) => multiply(m, GENERATOR_BY_KEY[key].matrix), IDENTITY);
}

// ---------- the three layers ----------

// 1. Which boxes there are: every path of up to `depth` moves from the center, never undoing
// the previous move. With depth 3 that is 1 + 4 + 12 + 36 = 53 ids. The id is the path itself;
// its length is the depth, its prefix is its parent, and its last letter is the move into it.
export function ids(depth) {
  const all = [''];
  const grow = (path) => {
    if (path.length >= depth) return;
    for (const { key } of GENERATORS) {
      if (!path.endsWith(inverseKey(key))) {
        all.push(path + key);
        grow(path + key);
      }
    }
  };
  grow('');
  return all;
}

// 2. Where a box goes, from its id and the space alone. The space is divided into thirds: the
// root fills the middle third in each direction. Each step halves the size and meets the
// parent corner to corner, so the centres move at most 0.75 + 0.375 + ... = 1.5 root widths
// from the middle. At infinite depth that is exactly the edge of the space, so the margin fits
// every descendant. The aspect ratio is whatever the space's is.
export function geometry(id, { width, height }) {
  let x = 0;
  let y = 0;
  let w = width / 3;
  let h = height / 3;
  for (const key of id) {
    const g = GENERATOR_BY_KEY[key];
    x += g.dx * (w + w / 2) / 2;
    y += g.dy * (h + h / 2) / 2;
    w /= 2;
    h /= 2;
  }
  return { x, y, w, h };
}

// 3. What a box shows when the center is at path `center`: the center's path followed by the
// box's id, with cancellations applied, and the matrix of that path. With the identity as the
// center this is the id itself and the matrix of the moves from the center, which is what
// the explanations are written in.
export function resolve(id, center) {
  let path = center;
  for (const key of id) path = extend(path, key);
  return { path, matrix: matrixOfPath(path) };
}

// ---------- values ----------

// A path as runs of one family of move, each with a signed exponent: 'LLRl' is L², R, L⁻¹.
// A path is reduced, so a run never mixes L with l or R with r.
export function pathRuns(path) {
  const runs = [];
  for (const key of path) {
    const family = key.toUpperCase();          // L and l share a family, R and r too
    const sign = key === family ? 1 : -1;
    const last = runs[runs.length - 1];
    if (last && last.family === family) last.exponent += sign;
    else runs.push({ family, exponent: sign });
  }
  return runs;
}

// The path as the terms of a continued fraction, before it is applied to the root's value:
// the signed exponents of its runs, with a leading 0 when the path starts with L, so
// R⁻¹ L L is [-1; 2] and L is [0; 1]. The empty path has no terms.
export function pathTerms(path) {
  const runs = pathRuns(path);
  const terms = runs.map((run) => run.exponent);
  if (runs.length > 0 && runs[0].family === 'L') terms.unshift(0);
  return terms;
}

// The partial quotients [a0; a1, a2, ...] of a node's value, read off its path.
//
// With R: x -> x + 1 and L: x -> 1 / (1 + 1/x), a run of a Rs adds a and a run of
// a Ls contributes a to the next level down, so a path is a continued fraction:
//   R^a0 L^a1 R^a2 ...  ->  [a0; a1, a2, ...], with the last term raised by 1
// because the innermost map is applied to the root's value, 1. The root's empty path gives [1].
export function continuedFractionTerms(path, side = 'right') {
  const terms = pathTerms(side === 'left' ? reversePath(path) : path);
  if (terms.length === 0) return [1];
  terms[terms.length - 1] += 1;
  return terms;
}

// Minkowski's ?(x) maps the Stern-Brocot tree onto the dyadic rationals: the mediant goes to
// the average of its bounds, so ?(1/2) = 1/2, ?(2/3) = 3/4, ?(2) = 2. That is the surreal
// number tree: a node's path, with R as + and L as −, is its sign expansion after the
// leading +. The root 1/1 is the surreal 1, and the tree below it is the surreal tree below 1.
// Extended by ?(x + 1) = ?(x) + 1, which also gives negatives: ?(−1/2) = −1/2.
//
// Returns the node's value as n / 2^k in lowest terms, or { infinity: ±1 } when it is p/0.
export function dyadicValue([a, b, c, d]) {
  let p = a + b;
  let q = c + d;
  if (q === 0) return { infinity: p < 0 ? -1 : 1 };
  if (q < 0) { p = -p; q = -q; }

  const whole = Math.floor(p / q);
  let num = p - whole * q; // 0 <= num < q
  let den = q;

  // Partial quotients [a1, a2, ...] of the fractional part, by Euclid's algorithm.
  const terms = [];
  while (num > 0) {
    const t = Math.floor(den / num);
    terms.push(t);
    [den, num] = [num, den - t * num];
  }

  // ?(fraction) = 2 * sum of (-1)^(i+1) / 2^(a1 + ... + ai), over the common denominator 2^(s-1).
  let s = 0;
  const partialSums = terms.map((t) => (s += t));
  let n = 0;
  partialSums.forEach((si, i) => { n += (i % 2 === 0 ? 1 : -1) * 2 ** (s - si); });
  const k = terms.length === 0 ? 0 : s - 1;

  // Already in lowest terms: the last partial quotient is at least 2, so n is odd when k > 0.
  return { n: n + whole * 2 ** k, k };
}

// Christoffel word of the pair (u, v) = (a + b, c + d), as { letter, negative } pairs,
// plus the index where its standard factorization splits it into two Christoffel words.
// 'x' is a horizontal step and 'y' a vertical one; a negative letter steps left or down.
// The word traces the lattice path from (0, 0) to (u, v) that stays weakly below the
// straight line between them and as close to it as possible.
export function christoffelWord(u, v) {
  const n = Math.abs(u);
  const m = Math.abs(v);

  // Lower word of (n, m): take a y step whenever that still stays below the line.
  // The factorization splits at the one path point closest to the line,
  // where m*i - n*j = 1.
  let i = 0;
  let j = 0;
  const word = [];
  let split = null;
  while (i < n || j < m) {
    if (j < m && (i === n || n * (j + 1) <= m * i)) {
      word.push('y');
      j += 1;
    } else {
      word.push('x');
      i += 1;
    }
    if (m * i - n * j === 1) split = word.length;
  }

  // Below the line means smaller y, so a negative v runs the path in reverse.
  if (v < 0) {
    word.reverse();
    if (split !== null) split = word.length - split;
  }

  const letters = word.map((letter) => ({
    letter,
    negative: letter === 'x' ? u < 0 : v < 0,
  }));
  return { letters, split };
}

// Which boxes belong to a direction: the Stern-Brocot half (only L and R), the inverse half
// (only l and r), or all of them. The center belongs to both halves. A box that mixes
// generators with inverses belongs to neither.
export function inDirection(id, direction) {
  if (direction === 'down') return /^[LR]*$/.test(id);
  if (direction === 'up') return /^[lr]*$/.test(id);
  return true;
}

// Which side a new move multiplies on. 'right' is Stern-Brocot: the path W1 W2 … Wn is the
// matrix W1·W2·…·Wn. 'left' is Calkin-Wilf: each new move multiplies on the left, so the same
// path is Wn·…·W2·W1. Either way a node's rational is its matrix applied to (1, 1): the sum of
// its columns. The path itself always lists the moves in the order they were taken.
export const SIDES = ['right', 'left'];

export function matrixOfPath(path, side = 'right') {
  const step = side === 'left'
    ? (m, key) => multiply(GENERATOR_BY_KEY[key].matrix, m)
    : (m, key) => multiply(m, GENERATOR_BY_KEY[key].matrix);
  return [...path].reduce(step, IDENTITY);
}

export function resolve(id, center, side = 'right') {
  let path = center;
  for (const key of id) path = extend(path, key);
  return { path, matrix: matrixOfPath(path, side), side };
}

export const reversePath = (path) => [...path].reverse().join('');
