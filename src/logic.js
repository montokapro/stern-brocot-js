// Pure math and layout for the Stern-Brocot matrix tree.
// No DOM access here, so everything is unit-testable and app.js stays thin.
//
// A matrix is a flat array [a, b, c, d] meaning [[a, b], [c, d]].
// Its columns are (right bound, left bound), so the root is the identity and
// the node's rational is the sum of the two columns: (a + b) / (c + d).

export const IDENTITY = [1, 0, 0, 1];

export function multiply([a, b, c, d], [e, f, g, h]) {
  return [a * e + b * g, a * f + b * h, c * e + d * g, c * f + d * h];
}

export const determinant = ([a, b, c, d]) => a * d - b * c;

// Each generator also says where its child is drawn relative to the parent
// (dx, dy: -1 left / +1 right, -1 up / +1 down). Every inverse points the
// opposite way from its generator, so the one slot a child never uses (the
// move that would undo the step it arrived by) always faces its parent.
export const GENERATORS = [
  { key: 'L', name: 'L',   matrix: [1, 0, 1, 1],   inverse: false, dx: -1, dy:  1 },
  { key: 'R', name: 'R',   matrix: [1, 1, 0, 1],   inverse: false, dx:  1, dy:  1 },
  { key: 'l', name: 'L⁻¹', matrix: [1, 0, -1, 1],  inverse: true,  dx:  1, dy: -1 },
  { key: 'r', name: 'R⁻¹', matrix: [1, -1, 0, 1],  inverse: true,  dx: -1, dy: -1 },
];

// INVERSE_OF[i] is the index of the generator that undoes generator i.
export const INVERSE_OF = [2, 3, 0, 1];

// The rational a node stands for, as {p, q} with q >= 0 (so 1/0 is infinity).
export function value([a, b, c, d]) {
  let p = a + b;
  let q = c + d;
  if (q < 0 || (q === 0 && p < 0)) { p = -p; q = -q; }
  return { p, q };
}

// export function formatValue(matrix) {
//   const { p, q } = value(matrix);
//   return `${p}/${q}`;
// }

// export function formatMatrix([a, b, c, d]) {
//   return `[${a} ${b}; ${c} ${d}]`;
// }

const INVERSE_KEY = { L: 'l', l: 'L', R: 'r', r: 'R' };

// Appends one move to a word, cancelling it against the last move when they are inverses.
export function extend(word, key) {
  return word[word.length - 1] === INVERSE_KEY[key] ? word.slice(0, -1) : [...word, key];
}

const wordId = (word) => word.join('') || 'e';

export function matrixOfWord(word) {
  return word.reduce(
    (m, key) => multiply(m, GENERATORS.find((g) => g.key === key).matrix),
    IDENTITY,
  );
}

// Every path of up to maxDepth moves from `center` (a word from the identity; default: the
// identity itself), never undoing the previous move. Depth counts moves from the center.
// Each node's word and matrix are absolute, so the labels are the same wherever the center is.
// `relative` is the product of the moves from the center to the node, so for every node
// matrix = (center's matrix) · relative. The explanations are written in terms of it.
export function buildTree({ maxDepth = 3, center = [] } = {}) {
  const root = {
    id: wordId(center), word: center, matrix: matrixOfWord(center),
    relative: IDENTITY,
    depth: 0, parentId: null, via: null,
  };
  const nodes = [root];
  const edges = [];

  const grow = (node) => {
    if (node.depth >= maxDepth) return;
    GENERATORS.forEach((g, i) => {
      if (node.via !== null && i === INVERSE_OF[node.via]) return;
      const word = extend(node.word, g.key);
      const child = {
        id: wordId(word),
        word,
        matrix: multiply(node.matrix, g.matrix),
        relative: multiply(node.relative, g.matrix),
        depth: node.depth + 1,
        parentId: node.id,
        via: i,
      };
      nodes.push(child);
      edges.push({ from: node.id, to: child.id, via: i });
      grow(child);
    });
  };

  grow(root);
  return { nodes, edges };
}

// Divides the space into thirds: the root fills the middle third in each direction.
// Each step halves the size and meets the parent corner to corner, so the centres move
// at most 0.75 + 0.375 + ... = 1.5 root widths from the middle. At infinite depth that is
// exactly the edge of the space, so the margin fits every descendant. The aspect ratio
// is whatever the space's is.
export function layoutTree({ nodes, edges }, { width, height }) {
  const byId = new Map();
  for (const n of nodes) {
    const w = width / 3 / 2 ** n.depth;
    const h = height / 3 / 2 ** n.depth;
    if (n.parentId === null) {
      byId.set(n.id, { ...n, x: 0, y: 0, w, h });
    } else {
      const p = byId.get(n.parentId);
      const g = GENERATORS[n.via];
      byId.set(n.id, {
        ...n, w, h,
        x: p.x + g.dx * (p.w + w) / 2,
        y: p.y + g.dy * (p.h + h) / 2,
      });
    }
  }
  return { nodes: [...byId.values()], edges, byId };
}

// The corner of `node` that the child reached by generator index `via` touches.
export function cornerOf(node, via) {
  const g = GENERATORS[via];
  return { x: node.x + g.dx * node.w / 2, y: node.y + g.dy * node.h / 2 };
}

// The partial quotients [a0; a1, a2, ...] of the node's value, read off node.word.
//
// With R: x -> x + 1 and L: x -> 1 / (1 + 1/x), a run of a Rs adds a and a run of
// a Ls contributes a to the next level down, so a word is a continued fraction:
//   R^a0 L^a1 R^a2 ...  ->  [a0; a1, a2, ...], with the last term raised by 1
// (the innermost map is applied to the root's value, 1). A word that starts with L
// has a0 = 0. The inverses L⁻¹ and R⁻¹ ('l' and 'r') count as negative exponents,
// so partial quotients can be zero or negative. The root's empty word gives [1].
export function continuedFractionTerms(word) {
  if (word.length === 0) return [1];

  const runs = [];
  for (const key of word) {
    const family = key.toUpperCase();          // L and l share a family, R and r too
    const sign = key === family ? 1 : -1;
    const last = runs[runs.length - 1];
    if (last && last.family === family) last.exponent += sign;
    else runs.push({ family, exponent: sign });
  }

  const terms = runs.map((run) => run.exponent);
  if (runs[0].family === 'L') terms.unshift(0);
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
