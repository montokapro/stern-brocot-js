// Pure string builders for MathML. No DOM access, so they are unit-testable.
// app.js drops the strings into the page; the browser does the math layout.

import { value } from './logic.js';

const MINUS = '\u2212';

// A number as MathML, with a real minus sign for negatives.
function number(v) {
  return v < 0
    ? `<mrow><mo>${MINUS}</mo><mn>${-v}</mn></mrow>`
    : `<mn>${v}</mn>`;
}

// An invisible copy of `inner` that takes up its width but draws nothing.
const phantom = (inner) => `<mphantom>${inner}</mphantom>`;

// One entry of a group that should line up by place value (a matrix column, or
// the numerator and denominator of a fraction). Chrome ignores text-align and
// columnalign on MathML, so it is done the TeX way: a narrower entry gets
// invisible digits, and an invisible minus if the group has a negative, in front
// of it. That puts "1" under the digit of "-1" instead of under its middle.
// The phantom minus needs lspace/rspace 0: alone in its group it would count as
// an infix operator and pick up extra spacing, making it wider than a real minus.
function aligned(v, group) {
  const digits = (x) => String(Math.abs(x)).length;
  const width = Math.max(...group.map(digits));
  const pad = phantom('<mn>0</mn>').repeat(width - digits(v))
    + (group.some((x) => x < 0) && v >= 0
      ? phantom(`<mo lspace="0" rspace="0">${MINUS}</mo>`)
      : '');
  return pad ? `<mrow>${pad}${number(v)}</mrow>` : number(v);
}

// [a b; c d] as a bracketed 2 x 2 table with each column right-aligned.
export function matrixML([a, b, c, d]) {
  const left = [a, c];
  const right = [b, d];
  const cell = (v, column) => `<mtd>${aligned(v, column)}</mtd>`;
  return '<math><mrow><mo>[</mo><mtable>'
    + `<mtr>${cell(a, left)}${cell(b, right)}</mtr>`
    + `<mtr>${cell(c, left)}${cell(d, right)}</mtr>`
    + '</mtable><mo>]</mo></mrow></math>';
}

// The node's rational as a stacked fraction, numerator and denominator aligned.
export function rationalML(matrix) {
  const { p, q } = value(matrix);
  return `<math><mfrac>${aligned(p, [p, q])}${aligned(q, [p, q])}</mfrac></math>`;
}
