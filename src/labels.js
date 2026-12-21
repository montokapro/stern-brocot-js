// Pure string builders for node labels and their explanations. No DOM access, so they are
// unit-testable. Everything is MathML; app.js drops it into the page.
//
// A label takes a node { path, matrix, prepend }, where path is in product order and matrix is
// the product of its moves. An explanation takes the same, resolved against the identity
// (explainNodes in app.js), so node.path is the box's own moves in product order and
// node.matrix is their product G. The box's full path is the center's path M followed by
// node.path, or node.path followed by M on the left side.

import {
  christoffelWord, continuedFractionTerms, dyadicValue, pathRuns, pathTerms,
} from './logic.js';

const MINUS = '\u2212';
const DOT = '<mo>\u22C5</mo>';
const THIN_SPACE = '<mtext>\u2009</mtext>';
const CENTER = '<mi>P</mi>';        // the center's own path
const HOLE = '<mi>\u25A1</mi>';

// ---------- building blocks ----------

const math = (inner) => `<math>${inner}</math>`;
const fraction = (top, bottom) => `<mfrac>${top}${bottom}</mfrac>`;

// A number as MathML, with a real minus sign for negatives.
function number(v) {
  return v < 0
    ? `<mrow><mo>${MINUS}</mo><mn>${-v}</mn></mrow>`
    : `<mn>${v}</mn>`;
}

// A small symbolic expression written as space-separated tokens: 'a + 2 b' or 'd - c'.
function expression(text) {
  const tokens = text.split(' ').map((token) => {
    if (token === '+') return '<mo>+</mo>';
    if (token === '-') return `<mo>${MINUS}</mo>`;
    return /^\d+$/.test(token) ? `<mn>${token}</mn>` : `<mi>${token}</mi>`;
  });
  return `<mrow>${tokens.join('')}</mrow>`;
}

// [a b; c d] as a bracketed 2 x 2 table, from four MathML entries.
function matrixTable([a, b, c, d]) {
  const row = (x, y) => `<mtr><mtd>${x}</mtd><mtd>${y}</mtd></mtr>`;
  return math(`<mrow><mo>[</mo><mtable>${row(a, b)}${row(c, d)}</mtable><mo>]</mo></mrow>`);
}

// [first; second, third, ...] from MathML items.
function bracketed([first, ...rest]) {
  const tail = rest.map((item, i) => `<mo>${i === 0 ? ';' : ','}</mo>${item}`).join('');
  return `<mrow><mo>[</mo>${first}${tail}<mo>]</mo></mrow>`;
}

// first + 1 / (second + 1 / (third + ...)), as nested fractions of MathML items.
function nestedFraction([first, ...rest]) {
  if (rest.length === 0) return first;
  return `<mrow>${first}<mo>+</mo><mfrac><mn>1</mn>${nestedFraction(rest)}</mfrac></mrow>`;
}

// ---------- explanation helpers ----------
// In an explanation, a, b, c, d are always the entries of the CENTER, M = [a b; c d], at every
// depth. With G = node.matrix, the node's true matrix is M·G on the right side and G·M on the
// left, so every entry is an integer combination of the center's entries.

// Integer coefficients on symbols as a token string: [2, -1] on [a, b] is '2 a - b'.
// Positive terms come first, so entries read 'b - a' and not '- a + b'.
function combination(coefficients, symbols) {
  const order = coefficients
    .map((_, i) => i)
    .sort((i, j) => Number(coefficients[i] < 0) - Number(coefficients[j] < 0));
  const tokens = [];
  for (const i of order) {
    const coefficient = coefficients[i];
    if (coefficient !== 0) {
      if (tokens.length > 0) tokens.push(coefficient < 0 ? '-' : '+');
      else if (coefficient < 0) tokens.push('-');
      if (Math.abs(coefficient) !== 1) tokens.push(String(Math.abs(coefficient)));
      tokens.push(symbols[i]);
    }
  }
  return tokens.length > 0 ? tokens.join(' ') : '0';
}

// The node's (p, q) in the center's entries: its true matrix applied to (1, 1).
function valueExpressions(node) {
  const [g11, g12, g21, g22] = node.matrix;
  const symbols = ['a', 'b', 'c', 'd'];
  let p;
  let q;
  if (node.prepend) {
    // G·M·(1, 1) = G·(a + b, c + d)
    p = [g11, g11, g12, g12];
    q = [g21, g21, g22, g22];
  } else {
    // M·G·(1, 1) = M·(s, t), where s and t are G's row sums
    const s = g11 + g12;
    const t = g21 + g22;
    p = [s, t, 0, 0];
    q = [0, 0, s, t];
  }
  return [expression(combination(p, symbols)), expression(combination(q, symbols))];
}

// ---------- path ----------

// One run as an upright letter to the power of its length: L, L³, L⁻¹. Upright, because these
// are fixed moves and P is the variable.
function move({ family, exponent }) {
  const letter = `<mi mathvariant="normal">${family}</mi>`;
  return exponent === 1 ? letter : `<msup>${letter}${number(exponent)}</msup>`;
}

// A path as condensed runs separated by thin spaces: L³ R L⁻¹. The empty path is empty.
const condensed = (path) => pathRuns(path).map(move).join(THIN_SPACE);

// The node's path, in product order.
export function pathLabel(node) {
  return math(`<mrow>${condensed(node.path)}</mrow>`);
}

// P L³ R L⁻¹ on the right, where the box's moves follow the center's path, and L³ R L⁻¹ P on
// the left, where they come before it. The center itself has no moves, so it is just P.
export function pathExplanation(node) {
  const moves = condensed(node.path);
  const parts = (node.prepend ? [moves, CENTER] : [CENTER, moves]).filter(Boolean);
  return math(`<mrow>${parts.join(THIN_SPACE)}</mrow>`);
}

// ---------- matrix ----------

export function matrixLabel(node) {
  return matrixTable(node.matrix.map(number));
}

// The true matrix entry by entry. With G on the right, the top row mixes a and b and the
// bottom row c and d; with G on the left, the left column mixes a and c and the right column
// b and d.
export function matrixExplanation(node) {
  const [g11, g12, g21, g22] = node.matrix;
  const entries = node.prepend
    ? [
      combination([g11, g12], ['a', 'c']), combination([g11, g12], ['b', 'd']),
      combination([g21, g22], ['a', 'c']), combination([g21, g22], ['b', 'd']),
    ]
    : [
      combination([g11, g21], ['a', 'b']), combination([g12, g22], ['a', 'b']),
      combination([g11, g21], ['c', 'd']), combination([g12, g22], ['c', 'd']),
    ];
  return matrixTable(entries.map(expression));
}

// ---------- rational ----------

// The node's rational as a stacked fraction: the sum of the two columns, top over bottom.
export function rationalLabel(node) {
  const [a, b, c, d] = node.matrix;
  return math(fraction(number(a + b), number(c + d)));
}

export function rationalExplanation(node) {
  const [top, bottom] = valueExpressions(node);
  return math(fraction(top, bottom));
}

// ---------- dyadic rational ----------

// The node's dyadic rational, labelled the way the surreal tree does it: an integer,
// or n over 2^k in lowest terms.
export function dyadicRationalLabel(node) {
  const dyadic = dyadicValue(node.matrix);
  if (dyadic.infinity) {
    const sign = dyadic.infinity < 0 ? `<mo>${MINUS}</mo>` : '';
    return math(`<mrow>${sign}<mi>\u221E</mi></mrow>`);
  }
  const { n, k } = dyadic;
  return math(k === 0 ? number(n) : fraction(number(n), `<mn>${2 ** k}</mn>`));
}

// ?(p/q), with p and q written in the center's entries.
export function dyadicRationalExplanation(node) {
  const [top, bottom] = valueExpressions(node);
  return math(`<mrow><mi>?</mi><mo>(</mo>${fraction(top, bottom)}<mo>)</mo></mrow>`);
}

// ---------- continued fractions ----------

// [a0; a1, a2, ...]
export function continuedFractionShorthandLabel(node) {
  return math(bracketed(continuedFractionTerms(node.path).map(number)));
}

// Right: P · [−1; 2], the center's path followed by the bare path to this box as a list, with
// no +1 (that belongs to the label). Left: [−1; 2] · P, the box's path first, since the box's
// moves come before the center's. The center has no moves, so it is just P.
export function continuedFractionShorthandExplanation(node) {
  if (node.path === '') return math(CENTER);
  const terms = bracketed(pathTerms(node.path).map(number));
  return math(`<mrow>${node.prepend ? terms + DOT + CENTER : CENTER + DOT + terms}</mrow>`);
}

// a0 + 1 / (a1 + 1 / (a2 + ...))
export function continuedFractionLabel(node) {
  return math(nestedFraction(continuedFractionTerms(node.path).map(number)));
}

// first + 1 / (second + ...) with `tail` added to the last term.
function tower(terms, tail) {
  const items = terms.map(number);
  items[items.length - 1] = `<mrow>${items[items.length - 1]}<mo>+</mo>${tail}</mrow>`;
  return nestedFraction(items);
}

// Right: P[□] · (−1 + 1/(2 + 1)). P has a hole, filled by the nested fraction of the path;
// the tower's final 1 is the root's value, the base the path acts on.
// Left: (−1 + 1/(2 + □)) · P. The tower has the hole, and P fills it. The hole is □ when the
// box's path ends in an R-run and 1/□ when it ends in an L-run, so you can see whether P's
// own outermost term merges or hangs below.
export function continuedFractionExplanation(node) {
  if (node.path === '') return math(CENTER);

  if (node.prepend) {
    const runs = pathRuns(node.path);
    const tail = runs[runs.length - 1].family === 'R' ? HOLE : fraction('<mn>1</mn>', HOLE);
    const outer = `<mrow><mo>(</mo>${tower(pathTerms(node.path), tail)}<mo>)</mo></mrow>`;
    return math(`<mrow>${outer}${DOT}${CENTER}</mrow>`);
  }

  const outer = `<mrow>${CENTER}<mo>[</mo>${HOLE}<mo>]</mo></mrow>`;
  const inner = `<mrow><mo>(</mo>${tower(pathTerms(node.path), '<mn>1</mn>')}<mo>)</mo></mrow>`;
  return math(`<mrow>${outer}${DOT}${inner}</mrow>`);
}

// ---------- Christoffel word ----------

// One letter, with a bar over it when negative: x̄ for x⁻¹.
function christoffelLetter({ letter, negative }) {
  return negative
    ? `<mover accent="true"><mi>${letter}</mi><mo>\u00AF</mo></mover>`
    : `<mi>${letter}</mi>`;
}

// The node's Christoffel word on one row, its two factors separated by a space.
export function christoffelWordLabel(node) {
  const [a, b, c, d] = node.matrix;
  const { letters, split } = christoffelWord(a + b, c + d);
  const factors = split === null ? [letters] : [letters.slice(0, split), letters.slice(split)];
  const words = factors.map((word) => `<mrow>${word.map(christoffelLetter).join('')}</mrow>`);
  return math(`<mrow>${words.join('<mtext>\u00A0</mtext>')}</mrow>`);
}

// w(u, v) with the pair (u, v) = (p, q) written in the center's entries.
export function christoffelWordExplanation(node) {
  const [u, v] = valueExpressions(node);
  return math(`<mrow><mi>w</mi><mo>(</mo>${u}<mo>,</mo>${v}<mo>)</mo></mrow>`);
}
