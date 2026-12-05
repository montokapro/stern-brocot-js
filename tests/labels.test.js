import { describe, it, expect } from 'vitest';
import { matrixLabel, rationalLabel } from '../src/labels.js';

const cells = (html) => [...html.matchAll(/<span class="cell">([^<]*)<\/span>/g)].map((m) => m[1]);

describe('matrixLabel', () => {
  it('puts the four entries in row-major order', () => {
    expect(cells(matrixLabel([1, 2, 3, 4]))).toEqual(['1', '2', '3', '4']);
  });

  it('writes negatives with a real minus sign', () => {
    expect(cells(matrixLabel([1, 0, -1, 1]))).toEqual(['1', '0', '\u22121', '1']);
  });
});

describe('rationalLabel', () => {
  it('stacks numerator over denominator', () => {
    expect(rationalLabel([1, 0, 1, 1])).toBe(
      '<div class="frac"><span class="num">1</span><span class="den">2</span></div>',
    );
  });

  it('keeps the sign on the numerator', () => {
    // [1 -2; 0 1] has value -1/1
    expect(rationalLabel([1, -2, 0, 1])).toContain('<span class="num">\u22121</span>');
  });

  it('shows the point at infinity as 1 over 0', () => {
    expect(rationalLabel([1, 0, -1, 1])).toContain('<span class="den">0</span>');
  });
});
