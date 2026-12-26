// Pure math and layout for the Stern-Brocot matrix tree.
// No DOM access here, so everything is unit-testable and app.js stays thin.
//
// A matrix is a flat array [a, b, c, d] meaning [[a, b], [c, d]].
// A node's rational is its matrix applied to (1, 1): the sum of its columns, (a + b) / (c + d).
//
// A path is a string of moves: 'L' and 'R' are the generators, 'l' and 'r' their inverses
// (R⁻¹ is 'r'). A path is written in PRODUCT ORDER: its matrix is the product of its moves read
// left to right, W1·W2·…·Wn. Which end a new move joins decides the tree. Appending it (on the
// back) gives the Stern-Brocot tree. Prepending it (on the front) gives the Calkin-Wilf tree.
// The functions that extend a path take a boolean, `prepend`, for which one.
//
// What L and R multiply by is configurable. A set of generators is { L, R, l, r }, built by
// makeGenerators from two matrices of determinant ±1, whose inverses it derives. The letters,
// and where their boxes go on screen, never change; only the matrices do. The identity is
// fixed for now.
//
// A box on screen is identified by its id: the moves from the center in the order taken, so
// the box reached by L then R⁻¹ is always 'Lr', wherever the center is. When prepending, a
// box's path is the reverse of its id, because each move joins the front.

export const IDENTITY = [1, 0, 0, 1];

export function multiply([a, b, c, d], [e, f, g, h]) {
  return [a * e + b * g, a * f + b * h, c * e + d * g, c * f + d * h];
}

export const determinant = ([a, b, c, d]) => a * d - b * c;

// ---------- moves and generators ----------

// Where each move's box is drawn relative to its parent (dx, dy: -1 left / +1 right,
// -1 up / +1 down). Every inverse points the opposite way from its generator, so the one slot
// a box never uses (the move that would undo the step it arrived by) always faces its parent.
// This depends on the letters alone, not on the matrices.
export const MOVES = [
  { key: 'L', dx: -1, dy:  1 },
  { key: 'R', dx:  1, dy:  1 },
  { key: 'l', dx:  1, dy: -1 },
  { key: 'r', dx: -1, dy: -1 },
];

const MOVE_BY_KEY = Object.fromEntries(MOVES.map((move) => [move.key, move]));

// The standard pair, which makes the Stern-Brocot and Calkin-Wilf trees.
export const STANDARD = { L: [1, 0, 1, 1], R: [1, 1, 0, 1] };

// A safety cap on a generator's entries, like the cap on a path from the URL: entries grow
// with every move.
export const MAX_ENTRY = 3;

// Whether `m` can be a generator: four integers of modest size and determinant 1 or -1, so
// that its inverse is also made of integers.
export function isGenerator(m) {
  return Array.isArray(m) && m.length === 4
    && m.every((x) => Number.isInteger(x) && Math.abs(x) <= MAX_ENTRY)
    && Math.abs(determinant(m)) === 1;
}

// The inverse of a matrix of determinant ±1: det · [d, -b, -c, a]. The + 0 turns a -0 into 0.
export function inverse([a, b, c, d]) {
  const det = a * d - b * c;
  return [d * det, -b * det, -c * det, a * det].map((x) => x + 0);
}

// The four moves' matrices from the two generators: { L, R, l, r }. Both must pass isGenerator.
export function makeGenerators(L, R) {
  return { L, R, l: inverse(L), r: inverse(R) };
}

export const STANDARD_GENERATORS = makeGenerators(STANDARD.L, STANDARD.R);

// A move's inverse is the same letter in the other case: L ↔ l, R ↔ r.
export const inverseKey = (key) =>
  (key === key.toUpperCase() ? key.toLowerCase() : key.toUpperCase());

// Adds one move to a path: on the front if `prepend`, else on the back. The move cancels
// against the move it lands next to when they are inverses.
export function extend(path, key, prepend) {
  if (prepend) return path.startsWith(inverseKey(key)) ? path.slice(1) : key + path;
  return path.endsWith(inverseKey(key)) ? path.slice(0, -1) : path + key;
}

// The matrix of a path: its moves' matrices multiplied left to right.
export function matrixOfPath(path, generators) {
  return [...path].reduce((m, key) => multiply(m, generators[key]), IDENTITY);
}

// ---------- the three layers ----------

// 1. Which boxes there are: every id of up to `depth` moves from the center, never undoing
// the previous move. With depth 3 that is 1 + 4 + 12 + 36 = 53 ids. The id is the moves in the
// order taken; its length is the depth, its prefix is its parent, and its last letter is the
// move into it.
export function ids(depth) {
  const all = [''];
  const grow = (path) => {
    if (path.length >= depth) return;
    for (const { key } of MOVES) {
      if (!path.endsWith(inverseKey(key))) {
        all.push(path + key);
        grow(path + key);
      }
    }
  };
  grow('');
  return all;
}

// Walks the moves in `id` from a root box. Each move goes to the corner of the current box
// and halves the size, so a child meets its parent corner to corner.
function chain(id, root) {
  let { x, y, w, h } = root;
  for (const key of id) {
    const move = MOVE_BY_KEY[key];
    x += move.dx * (w + w / 2) / 2;
    y += move.dy * (h + h / 2) / 2;
    w /= 2;
    h /= 2;
  }
  return { x, y, w, h };
}

// 2. Where a box goes, from its id and the space alone. The space is divided into thirds: the
// root fills the middle third in each direction. Each step halves the size and meets the
// parent corner to corner, so the centres move at most 0.75 + 0.375 + ... = 1.5 root widths
// from the middle. At infinite depth that is exactly the edge of the space, so the margin fits
// every descendant. The aspect ratio is whatever the space's is.
export function geometry(id, { width, height }) {
  return chain(id, { x: 0, y: 0, w: width / 3, h: height / 3 });
}

// 3. What a box shows when the center is at path `center`: the box's moves added to the
// center's path one at a time, on the front if `prepend` and on the back otherwise, with
// cancellations applied, and the matrix of the result under `generators`. With the identity as
// the center, the path is the box's own moves in product order and the matrix is their
// product, which is what the explanations are written in. `prepend` travels with the node so
// labels can tell which end the box's moves joined.
export function resolve(id, center, prepend, generators) {
  let path = center;
  for (const key of id) path = extend(path, key, prepend);
  return { path, matrix: matrixOfPath(path, generators), prepend };
}

// Which boxes belong to a direction: the Stern-Brocot half (only L and R), the inverse half
// (only l and r), or all of them. The center belongs to both halves. A box that mixes
// generators with inverses belongs to neither.
export function inDirection(id, direction) {
  if (direction === 'down') return /^[LR]*$/.test(id);
  if (direction === 'up') return /^[lr]*$/.test(id);
  return true;
}

// ---------- the trail ----------

// The boxes on the way back to the identity, as ids: the center '' first, then each box you
// reach by undoing the newest move, then the one before, up to `depth` links. When appending,
// the newest move is the last letter of the path, and when prepending it is the first, and
// either way undoing it is its inverse.
export function trail(path, prepend, depth) {
  const newestFirst = prepend ? [...path] : [...path].reverse();
  const undo = newestFirst.map(inverseKey).join('');
  return Array.from({ length: Math.min(undo.length, depth) + 1 }, (_, i) => undo.slice(0, i));
}

// The quadrilateral linking a box to its child, as four [x, y] points in the order to draw
// them, given both boxes' geometry and the move into the child. Two points lie in the parent,
// at (w/4, 0) and (0, h/4) from its center on the side the child is on. Two lie in the child, at
// (w/4, 0) and (0, h/4) from its center on the side the parent is on. The child is half the
// size, so the far end is half the width of the near one. The parent's x-point joins the
// child's y-point and the other way round, which keeps the quadrilateral convex. Swapping the
// two boxes and using the inverse move gives the same four points.
export function ribbonBetween(parent, child, move) {
  const { dx, dy } = MOVE_BY_KEY[move];
  return [
    [parent.x + dx * parent.w / 4, parent.y],
    [parent.x, parent.y + dy * parent.h / 4],
    [child.x - dx * child.w / 4, child.y],
    [child.x, child.y - dy * child.h / 4],
  ];
}

// The same, for two boxes at rest, given as ids.
export function ribbon(parentId, childId, space) {
  return ribbonBetween(geometry(parentId, space), geometry(childId, space), childId.slice(-1));
}

// ---------- stepping ----------
// A step moves the center to one of its neighbors, `move`. Every box keeps its place in the
// tree and gets a new id, because ids are relative to the center.

// The id a box has after the center steps to its neighbor `move`: its path from that neighbor.
// A box through the neighbor loses its first letter; any other box is reached by going back
// through the old center first.
export function stepId(id, move) {
  return id.startsWith(move) ? id.slice(1) : inverseKey(move) + id;
}

// Every box that is visible before a step to `move`, after it, or both, by its id before the
// step: the old ball, plus the boxes one level past its edge that the step brings in. Boxes
// of the old ball that the step pushes past the edge are in it too, until it ends.
export function stepIds(depth, move) {
  return ids(depth + 1).filter((id) => id.length <= depth || id.startsWith(move));
}

// Where a box is a fraction t of the way through a step to `move`, from its id before the step.
// During the step there are two centers: the old one O shrinks from the full size to half, and
// the new one N grows from half to the full size. Boxes through N hang from N and every other
// box hangs from O, each with its chain of halving sizes from its center's size. So a size w
// becomes w·2^t or w·2^-t, a constant ratio per unit of t, and every box still meets its parent
// corner to corner. The view is centered a fraction t of the way from O to N, so O is centered
// at t = 0 and N at t = 1.
export function geometryDuring(id, move, t, { width, height }) {
  const { dx, dy } = MOVE_BY_KEY[move];
  const sizeO = { w: width / 3 * 2 ** -t, h: height / 3 * 2 ** -t };
  const sizeN = { w: width / 3 * 2 ** (t - 1), h: height / 3 * 2 ** (t - 1) };
  const n = { x: dx * (sizeO.w + sizeN.w) / 2, y: dy * (sizeO.h + sizeN.h) / 2 };

  const throughN = id.startsWith(move);
  const box = throughN
    ? chain(id.slice(1), { x: n.x, y: n.y, w: sizeN.w, h: sizeN.h })
    : chain(id, { x: 0, y: 0, w: sizeO.w, h: sizeO.h });
  return { x: box.x - t * n.x, y: box.y - t * n.y, w: box.w, h: box.h };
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
//
// This and continuedFractionTerms read the path through the STANDARD maps, R: x -> x + 1 and
// L: x -> 1 / (1 + 1/x), whatever the generators are. With other generators they describe the
// path, and no longer agree with the box's own rational.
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
// because the innermost map is applied to the root's value, 1. The first move is the outermost
// term, and a path is written in product order, so this reads the same either way a move was
// added. The root's empty path gives [1].
export function continuedFractionTerms(path) {
  const terms = pathTerms(path);
  if (terms.length === 0) return [1];
  terms[terms.length - 1] += 1;
  return terms;
}

// Minkowski's ?(x) maps the Stern-Brocot tree onto the dyadic rationals: the mediant goes to
// the average of its bounds, so ?(1/2) = 1/2, ?(2/3) = 3/4, ?(2) = 2. That is the surreal
// number tree: a node's path, with R as + and L as −, is its sign expansion after the
// leading +. The root 1/1 is the surreal 1, and the tree below it is the surreal tree below 1.
// Extended by ?(x + 1) = ?(x) + 1, which also gives negatives: ?(−1/2) = −1/2.
// That reading of the path only holds for the standard generators; the value is computed from
// the matrix, so it is well defined for any.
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
