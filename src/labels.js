// Pure string builders for node labels. No DOM access, so they are unit-testable.
//
// Each number is its own MathML <math> element, so the minus sign and digits come
// from the math font. The 2D layout (matrix columns, fraction bar) is plain HTML
// and CSS in index.html, where each term is right-aligned by the browser. MathML
// cannot do that in Chrome: it ignores text-align and columnalign on table cells.

import { continuedFractionTerms, christoffelWord, dyadicValue } from './logic.js';

const MINUS = '\u2212';

// A number as MathML, with a real minus sign for negatives.
function number(v) {
  return v < 0
    ? `<mrow><mo>${MINUS}</mo><mn>${-v}</mn></mrow>`
    : `<mn>${v}</mn>`;
}

const math = (inner) => `<math>${inner}</math>`;

// [a b; c d] as a bracketed 2 x 2 table.
export function matrixLabel(node) {
  const [a, b, c, d] = node.matrix;
  const row = (x, y) => `<mtr><mtd>${number(x)}</mtd><mtd>${number(y)}</mtd></mtr>`;
  return math(`<mrow><mo>[</mo><mtable>${row(a, b)}${row(c, d)}</mtable><mo>]</mo></mrow>`);
}

// The node's rational as a stacked fraction.
export function rationalLabel(node) {
  const [a, b, c, d] = node.matrix;
  return math(`<mfrac>${number(a + b)}${number(c + d)}</mfrac>`);
}

// The node's dyadic rational, labelled the way the surreal tree does it: an integer,
// or n over 2^k in lowest terms.
export function dyadicRationalLabel(node) {
  const dyadic = dyadicValue(node.matrix);
  if (dyadic.infinity) {
    const sign = dyadic.infinity < 0 ? `<mo>${MINUS}</mo>` : '';
    return math(`<mrow>${sign}<mi>\u221E</mi></mrow>`);
  }
  const { n, k } = dyadic;
  return math(k === 0 ? number(n) : `<mfrac>${number(n)}<mn>${2 ** k}</mn></mfrac>`);
}

// [a0; a1, a2, ...]
export function continuedFractionShorthandLabel(node) {
  const [first, ...rest] = continuedFractionTerms(node.word);
  const tail = rest
    .map((t, i) => `<mo>${i === 0 ? ';' : ','}</mo>${number(t)}`)
    .join('');
  return math(`<mrow><mo>[</mo>${number(first)}${tail}<mo>]</mo></mrow>`);
}

// a0 + 1 / (a1 + 1 / (a2 + ...)), as nested fractions.
function nestedFraction([first, ...rest]) {
  if (rest.length === 0) return number(first);
  return `<mrow>${number(first)}<mo>+</mo><mfrac><mn>1</mn>${nestedFraction(rest)}</mfrac></mrow>`;
}

export function continuedFractionLabel(node) {
  return math(nestedFraction(continuedFractionTerms(node.word)));
}

// One factor of the word as a 2-row table. Each column holds its letter on the row for its
// sign; the other row holds an invisible letter, so an all-negative word still sits on the
// bottom row and a mixed word keeps its columns lined up.
function christoffelTable(letters) {
  const cell = (letter, shown) => `<mtd>${shown
    ? `<mi>${letter}</mi>`
    : `<mphantom><mi>${letter}</mi></mphantom>`}</mtd>`;
  const top = letters.map(({ letter, negative }) => cell(letter, !negative)).join('');
  const bottom = letters.map(({ letter, negative }) => cell(letter, negative)).join('');
  return `<mtable><mtr>${top}</mtr><mtr>${bottom}</mtr></mtable>`;
}

// The node's Christoffel word. The `|` is stretchy, so it spans both rows like the
// brackets in the matrix label.
export function christoffelWordLabel(node) {
  const [a, b, c, d] = node.matrix;
  const { letters, split } = christoffelWord(a + b, c + d);
  if (split === null) return math(christoffelTable(letters));
  return math('<mrow>'
    + christoffelTable(letters.slice(0, split))
    + '<mo>|</mo>'
    + christoffelTable(letters.slice(split))
    + '</mrow>');
}
