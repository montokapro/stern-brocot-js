// Pure string builders for node labels and their explanations. No DOM access, so they are
// unit-testable. Everything is MathML; app.js drops it into the page.

import {
  continuedFractionTerms,
  christoffelWord,
  dyadicValue,
  pathRuns,
  pathTerms
} from './logic.js';

const MINUS = '\u2212';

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

// ---------- explanations ----------
// Explanations take nodes resolved against the identity (explainNodes in app.js), so node.matrix
// is G and node.path is the path of moves from the CENTER to the node. In the output, a, b, c, d
// are the center's entries, and the node's true matrix is M·G.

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

// The node's (p, q) = M·G·(1, 1): its column sums, in the center's entries.
function valueExpressions(node) {
  const [g11, g12, g21, g22] = node.matrix;
  const s = g11 + g12;
  const t = g21 + g22;
  return [
    expression(combination([s, t], ['a', 'b'])),
    expression(combination([s, t], ['c', 'd'])),
  ];
}

// ---------- path -----------

const THIN_SPACE = '<mtext>\u2009</mtext>';

// One run as an upright letter to the power of its length: L, L³, L⁻¹. Upright, because
// these are fixed moves and P is the variable.
function move({ family, exponent }) {
  const letter = `<mi mathvariant="normal">${family}</mi>`;
  return exponent === 1 ? letter : `<msup>${letter}${number(exponent)}</msup>`;
}

// A path as condensed runs separated by thin spaces: L³ R L⁻¹. The empty path is empty.
const condensed = (path) => pathRuns(path).map(move).join(THIN_SPACE);

// The node's path from the identity.
export function pathLabel(node) {
  return math(`<mrow>${condensed(node.path)}</mrow>`);
}

// P L³ R L⁻¹: the center's path followed by the moves from the center to this box.
// The center itself has no moves, so it is just P.
export function pathExplanation(node) {
  const parts = [CENTER, condensed(node.path)].filter(Boolean);
  return math(`<mrow>${parts.join(THIN_SPACE)}</mrow>`);
}

// ---------- matrix ----------

export function matrixLabel(node) {
  return matrixTable(node.matrix.map(number));
}

// M·G entry by entry: the top row mixes a and b, the bottom row c and d.
export function matrixExplanation(node) {
  const [g11, g12, g21, g22] = node.matrix;
  return matrixTable([
    combination([g11, g21], ['a', 'b']), combination([g12, g22], ['a', 'b']),
    combination([g11, g21], ['c', 'd']), combination([g12, g22], ['c', 'd']),
  ].map(expression));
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

// a0 + 1 / (a1 + 1 / (a2 + ...))
export function continuedFractionLabel(node) {
  return math(nestedFraction(continuedFractionTerms(node.path).map(number)));
}

const DOT = '<mo>\u22C5</mo>';
const CENTER = '<mi>P</mi>';       // the center's own path
const HOLE = '<mi>\u25A1</mi>';

// first + 1 / (second + 1 / (third + ...)), with `tail` added to the last term.
function tower(terms, tail) {
  const items = terms.map(number);
  items[items.length - 1] = `<mrow>${items[items.length - 1]}<mo>+</mo>${tail}</mrow>`;
  return nestedFraction(items);
}

// P · [−1; 2]: the center's path followed by the bare path to this node, as a bracketed list.
// The list has no +1 (that belongs to the label). The center itself has no moves: just P.
export function continuedFractionShorthandExplanation(node) {
  const terms = pathTerms(node.path);
  if (terms.length === 0) return math(CENTER);
  return math(`<mrow>${CENTER}${DOT}${bracketed(terms.map(number))}</mrow>`);
}

// P[□] · (−1 + 1/(2 + 1)): P with a hole in it, filled by the nested fraction of the path.
// The tower's final 1 is the root's value, the base the path acts on. The terms are the same
// numbers as in the bracket form above; the nested form just adds that base.
export function continuedFractionExplanation(node) {
  const terms = pathTerms(node.path);
  if (terms.length === 0) return math(CENTER);
  const outer = `<mrow>${CENTER}<mo>[</mo>${HOLE}<mo>]</mo></mrow>`;
  const inner = `<mrow><mo>(</mo>${tower(terms, '<mn>1</mn>')}<mo>)</mo></mrow>`;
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
