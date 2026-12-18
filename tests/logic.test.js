// Tests for logic.js, in the order the file reads: matrices, moves, the three layers
// (ids, geometry, resolve), then the values built on paths.

import { describe, it, expect } from 'vitest';
import {
  IDENTITY, GENERATORS, multiply, determinant, extend, matrixOfPath, ids, geometry, resolve,
  inDirection, pathRuns, pathTerms, continuedFractionTerms, dyadicValue, christoffelWord,
  ribbon, trail, ribbonBetween, stepId, stepIds, geometryDuring, inverseKey
} from '../src/logic.js';

// ---------- fixtures ----------

const SPACE = { width: 1200, height: 900 };
const DEPTH = 3;
const INVERSES = { L: 'l', l: 'L', R: 'r', r: 'R' };

const allIds = ids(DEPTH);
const nonRoot = allIds.filter((id) => id.length > 0);

const generator = (key) => GENERATORS.find((g) => g.key === key);
const reversed = (path) => [...path].reverse().join('');
const sums = ([a, b, c, d]) => [a + b, c + d];             // a node's rational as (p, q)
const toNumber = ({ n, k }) => n / 2 ** k;
const letters = (u, v) => christoffelWord(u, v).letters.map((l) => l.letter).join('');
const evaluate = ([first, ...rest]) => (rest.length === 0 ? first : first + 1 / evaluate(rest));

// ---------- matrices ----------

describe('multiply', () => {
  it('has the identity as a neutral element', () => {
    const m = [1, 2, 3, 4];
    expect(multiply(IDENTITY, m)).toEqual(m);
    expect(multiply(m, IDENTITY)).toEqual(m);
  });

  it('multiplies row by column', () => {
    expect(multiply([1, 2, 3, 4], [5, 6, 7, 8])).toEqual([19, 22, 43, 50]);
  });
});

describe('determinant', () => {
  it('is ad - bc', () => {
    expect(determinant(IDENTITY)).toBe(1);
    expect(determinant([1, 2, 3, 4])).toBe(-2);
  });
});

// ---------- moves ----------

describe('GENERATORS', () => {
  it('are L, R and their inverses, once each', () => {
    expect(GENERATORS.map((g) => g.key).sort()).toEqual(['L', 'R', 'l', 'r']);
  });

  it('all have determinant 1', () => {
    for (const g of GENERATORS) expect(determinant(g.matrix)).toBe(1);
  });

  it.each(['L', 'R', 'l', 'r'])('%s and its inverse cancel in either order', (key) => {
    const m = generator(key).matrix;
    const inverse = generator(INVERSES[key]).matrix;
    expect(multiply(m, inverse)).toEqual(IDENTITY);
    expect(multiply(inverse, m)).toEqual(IDENTITY);
  });

  it.each(['L', 'R'])('draws %s and its inverse in opposite directions', (key) => {
    const g = generator(key);
    const inverse = generator(INVERSES[key]);
    expect([inverse.dx, inverse.dy]).toEqual([-g.dx, -g.dy]);
  });
});

describe('extend', () => {
  it('appends a move on the right', () => {
    expect(extend('', 'L', false)).toBe('L');
    expect(extend('R', 'L', false)).toBe('RL');
    expect(extend('R', 'R', false)).toBe('RR');
  });

  it('prepends a move on the left', () => {
    expect(extend('', 'L', true)).toBe('L');
    expect(extend('R', 'L', true)).toBe('LR');
    expect(extend('R', 'R', true)).toBe('RR');
  });

  it('cancels a move against its inverse at the end it joins', () => {
    expect(extend('R', 'r', false)).toBe('');
    expect(extend('Lr', 'R', false)).toBe('L');
    expect(extend('R', 'r', true)).toBe('');
    expect(extend('Rl', 'r', true)).toBe('l');
  });

  it('does not cancel against the other end', () => {
    expect(extend('Rl', 'r', false)).toBe('Rlr');
    expect(extend('Lr', 'R', true)).toBe('RLr');
  });
});

describe('matrixOfPath', () => {
  it('gives the identity for the empty path', () => {
    expect(matrixOfPath('')).toEqual(IDENTITY);
  });

  it('gives the generator for a single move', () => {
    for (const { key, matrix } of GENERATORS) expect(matrixOfPath(key)).toEqual(matrix);
  });

  it('multiplies the moves left to right', () => {
    expect(matrixOfPath('LR')).toEqual([1, 1, 1, 2]);
    expect(matrixOfPath('RL')).toEqual([2, 1, 1, 1]);
    expect(matrixOfPath('LRl')).toEqual(multiply(matrixOfPath('LR'), matrixOfPath('l')));
  });

  it('gives the identity for a move followed by its inverse', () => {
    expect(matrixOfPath('Rr')).toEqual(IDENTITY);
    expect(matrixOfPath('lL')).toEqual(IDENTITY);
  });

  it('has determinant 1 for every box', () => {
    for (const id of allIds) expect(determinant(matrixOfPath(id))).toBe(1);
  });

  it('reaches six matrices by two paths each, by the braid relations', () => {
    // L R⁻¹ L = R⁻¹ L R⁻¹ and R L⁻¹ R = L⁻¹ R L⁻¹, and their consequences
    const byMatrix = new Map();
    for (const id of allIds) {
      const key = matrixOfPath(id).join(',');
      byMatrix.set(key, [...(byMatrix.get(key) ?? []), id]);
    }
    const groups = [...byMatrix.values()].filter((g) => g.length > 1).map((g) => g.sort());
    expect(groups).toHaveLength(6);
    groups.forEach((g) => expect(g).toHaveLength(2));
    expect(groups).toContainEqual(['LrL', 'rLr']);
    expect(groups).toContainEqual(['RlR', 'lRl']);
  });
});

// ---------- layer 1: which boxes there are ----------

describe('ids', () => {
  it('has 1, 4, 12 and 36 ids at lengths 0 to 3', () => {
    const counts = [0, 0, 0, 0];
    allIds.forEach((id) => counts[id.length]++);
    expect(counts).toEqual([1, 4, 12, 36]);
  });

  it('is only the empty path at depth 0, and adds a level for each depth', () => {
    expect(ids(0)).toEqual(['']);
    expect(ids(1).sort()).toEqual(['', 'L', 'R', 'l', 'r']);
    expect(ids(4)).toHaveLength(1 + 4 + 12 + 36 + 108);
  });

  it('has no duplicates', () => {
    expect(new Set(allIds).size).toBe(allIds.length);
  });

  it('never undoes the previous move', () => {
    for (const id of allIds) expect(id).not.toMatch(/Ll|lL|Rr|rR/);
  });

  it('contains the parent of every id', () => {
    const all = new Set(allIds);
    for (const id of nonRoot) expect(all.has(id.slice(0, -1))).toBe(true);
  });
});

// ---------- layer 2: where a box goes ----------

describe('geometry', () => {
  it('puts the root in the middle third', () => {
    expect(geometry('', SPACE)).toEqual({ x: 0, y: 0, w: 400, h: 300 });
  });

  it('places a box from the moves in its id', () => {
    expect(geometry('L', SPACE)).toEqual({ x: -300, y: 225, w: 200, h: 150 });
    expect(geometry('LR', SPACE)).toEqual({ x: -150, y: 337.5, w: 100, h: 75 });
  });

  it('halves the size at every step', () => {
    for (const id of allIds) {
      const { w, h } = geometry(id, SPACE);
      expect(w).toBeCloseTo(SPACE.width / 3 / 2 ** id.length);
      expect(h).toBeCloseTo(SPACE.height / 3 / 2 ** id.length);
    }
  });

  it('meets each box to its parent corner to corner', () => {
    for (const id of nonRoot) {
      const g = generator(id.slice(-1));
      const parent = geometry(id.slice(0, -1), SPACE);
      const child = geometry(id, SPACE);
      expect(parent.x + g.dx * parent.w / 2).toBeCloseTo(child.x - g.dx * child.w / 2);
      expect(parent.y + g.dy * parent.h / 2).toBeCloseTo(child.y - g.dy * child.h / 2);
    }
  });

  it('never overlaps two boxes', () => {
    const boxes = allIds.map((id) => geometry(id, SPACE));
    for (let i = 0; i < boxes.length; i++) {
      for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i];
        const b = boxes[j];
        const overlapX = (a.w + b.w) / 2 - Math.abs(a.x - b.x);
        const overlapY = (a.h + b.h) / 2 - Math.abs(a.y - b.y);
        expect(overlapX > 1e-9 && overlapY > 1e-9).toBe(false);
      }
    }
  });

  it('keeps every box strictly inside the space, at any depth', () => {
    for (const id of ids(6)) {
      const { x, y, w, h } = geometry(id, SPACE);
      expect(Math.abs(x) + w / 2).toBeLessThan(SPACE.width / 2);
      expect(Math.abs(y) + h / 2).toBeLessThan(SPACE.height / 2);
    }
  });

  it('scales with the space', () => {
    const doubled = { width: 2 * SPACE.width, height: 2 * SPACE.height };
    for (const id of allIds) {
      const small = geometry(id, SPACE);
      const big = geometry(id, doubled);
      for (const field of ['x', 'y', 'w', 'h']) expect(big[field]).toBeCloseTo(2 * small[field]);
    }
  });

  it('takes horizontal values from the width alone and vertical ones from the height alone', () => {
    const shorter = { width: SPACE.width, height: 100 };
    const narrower = { width: 100, height: SPACE.height };
    for (const id of allIds) {
      const base = geometry(id, SPACE);
      expect(geometry(id, shorter).x).toBeCloseTo(base.x);
      expect(geometry(id, shorter).w).toBeCloseTo(base.w);
      expect(geometry(id, narrower).y).toBeCloseTo(base.y);
      expect(geometry(id, narrower).h).toBeCloseTo(base.h);
    }
  });
});

// ---------- layer 3: what a box shows ----------

describe('resolve on the right (Stern-Brocot)', () => {
  it('is the id itself when the center is the identity', () => {
    for (const id of allIds) {
      expect(resolve(id, '', false)).toEqual({ path: id, matrix: matrixOfPath(id), left: false });
    }
  });

  it('cancels moves against the center', () => {
    expect(resolve('r', 'R', false)).toEqual({ path: '', matrix: IDENTITY, left: false });
    expect(resolve('lR', 'RL', false).path).toBe('RR');
  });

  it('appends moves that do not cancel', () => {
    expect(resolve('LR', 'RL', false).path).toBe('RLLR');
    expect(resolve('L', 'R', false).matrix).toEqual([2, 1, 1, 1]);
  });

  it("multiplies the center's matrix by the box's, even where moves cancel", () => {
    const center = 'RL';
    for (const id of allIds) {
      expect(resolve(id, center, false).matrix)
        .toEqual(multiply(matrixOfPath(center), matrixOfPath(id)));
    }
  });

  it('always gives a reduced path', () => {
    for (const id of allIds) expect(resolve(id, 'RLr', false).path).not.toMatch(/Ll|lL|Rr|rR/);
  });
});

describe('resolve on the left (Calkin-Wilf)', () => {
  it("is the id reversed when the center is the identity, because each move is prepended", () => {
    for (const id of allIds) {
      expect(resolve(id, '', true)).toEqual({
        path: reversed(id), matrix: matrixOfPath(reversed(id)), left: true,
      });
    }
  });

  it.each([
    ['', '', [1, 1]],
    ['L', 'L', [1, 2]],
    ['R', 'R', [2, 1]],
    ['LL', 'LL', [1, 3]],
    ['LR', 'RL', [3, 2]],
    ['RL', 'LR', [2, 3]],
    ['RR', 'RR', [3, 1]],
  ])('gives the Calkin-Wilf rational for the box %j', (id, path, rational) => {
    const node = resolve(id, '', true);
    expect(node.path).toBe(path);
    expect(sums(node.matrix)).toEqual(rational);
  });

  it('prepends moves to the center', () => {
    expect(resolve('R', 'RL', true).path).toBe('RRL');
    expect(resolve('LR', 'RL', true).path).toBe('RLRL');
  });

  it('cancels moves against the front of the center', () => {
    expect(resolve('r', 'R', true)).toEqual({ path: '', matrix: IDENTITY, left: true });
    expect(resolve('r', 'RL', true).path).toBe('L');
  });

  it("multiplies the box's matrix by the center's, even where moves cancel", () => {
    const center = 'RL';
    for (const id of allIds) {
      expect(resolve(id, center, true).matrix)
        .toEqual(multiply(matrixOfPath(reversed(id)), matrixOfPath(center)));
    }
  });

  it('always gives a reduced path', () => {
    for (const id of allIds) expect(resolve(id, 'RLr', true).path).not.toMatch(/Ll|lL|Rr|rR/);
  });

  it('keeps the same matrix for the center when the side flips', () => {
    // a path is in product order, so flipping the side reinterprets nothing
    expect(resolve('', 'RLr', true).matrix).toEqual(resolve('', 'RLr', false).matrix);
  });
});

describe('inDirection', () => {
  it('lights every box for both', () => {
    for (const id of allIds) expect(inDirection(id, 'both')).toBe(true);
  });

  it('lights the L and R half for down, and the inverse half for up', () => {
    expect(allIds.filter((id) => inDirection(id, 'down'))).toHaveLength(15);
    expect(allIds.filter((id) => inDirection(id, 'up'))).toHaveLength(15);
  });

  it('lights the center in both, and mixed boxes in neither', () => {
    expect(inDirection('', 'down')).toBe(true);
    expect(inDirection('', 'up')).toBe(true);
    expect(inDirection('Lr', 'down')).toBe(false);
    expect(inDirection('Lr', 'up')).toBe(false);
  });
});

// ---------- values ----------

describe('rationals (the column sums)', () => {
  it.each([
    ['', [1, 1]],
    ['L', [1, 2]],
    ['R', [2, 1]],
    ['LR', [2, 3]],
    ['RL', [3, 2]],
    ['l', [1, 0]],    // the point at infinity
    ['r', [0, 1]],
    ['ll', [1, -1]],  // signs are not normalized
  ])('the path %j has value %j', (path, expected) => {
    expect(sums(matrixOfPath(path))).toEqual(expected);
  });
});

describe('pathRuns', () => {
  it.each([
    ['', []],
    ['LLL', [{ family: 'L', exponent: 3 }]],
    ['LLRl', [
      { family: 'L', exponent: 2 },
      { family: 'R', exponent: 1 },
      { family: 'L', exponent: -1 },
    ]],
    ['rr', [{ family: 'R', exponent: -2 }]],
  ])('the path %j has runs %j', (path, expected) => {
    expect(pathRuns(path)).toEqual(expected);
  });
});

describe('pathTerms', () => {
  it.each([
    ['', []],
    ['R', [1]],
    ['RR', [2]],
    ['L', [0, 1]],
    ['LL', [0, 2]],
    ['RL', [1, 1]],
    ['LR', [0, 1, 1]],
    ['r', [-1]],
    ['l', [0, -1]],
    ['rLL', [-1, 2]],
    ['LrL', [0, 1, -1, 1]],
  ])('the path %j has terms %j', (path, expected) => {
    expect(pathTerms(path)).toEqual(expected);
  });
});

describe('continuedFractionTerms', () => {
  it.each([
    ['', [1]],
    ['R', [2]],
    ['L', [0, 2]],
    ['LR', [0, 1, 2]],
    ['RL', [1, 2]],
    ['l', [0, 0]],
    ['r', [0]],
    ['LrL', [0, 1, -1, 2]],
  ])('the path %j has terms %j', (path, expected) => {
    expect(continuedFractionTerms(path)).toEqual(expected);
  });

  it('is the path terms with 1 added to the last one', () => {
    for (const id of nonRoot) {
      const expected = pathTerms(id);
      expected[expected.length - 1] += 1;
      expect(continuedFractionTerms(id)).toEqual(expected);
    }
  });

  it("evaluates to the box's rational wherever that is finite, on either side", () => {
    for (const left of [false, true]) {
      for (const id of allIds) {
        const { path, matrix } = resolve(id, '', left);
        const [p, q] = sums(matrix);
        if (q !== 0) expect(evaluate(continuedFractionTerms(path))).toBeCloseTo(p / q);
      }
    }
  });
});

describe('dyadicValue', () => {
  it.each([
    ['', { n: 1, k: 0 }],
    ['L', { n: 1, k: 1 }],
    ['R', { n: 2, k: 0 }],
    ['LL', { n: 1, k: 2 }],
    ['LR', { n: 3, k: 2 }],
    ['RL', { n: 3, k: 1 }],
    ['RR', { n: 3, k: 0 }],
    ['r', { n: 0, k: 0 }],
    ['LrL', { n: -1, k: 0 }],
    ['rL', { n: -1, k: 1 }],
    ['ll', { n: -1, k: 0 }],       // 1 over -1 is the integer -1
    ['l', { infinity: 1 }],
  ])('the path %j has value %j', (path, expected) => {
    expect(dyadicValue(matrixOfPath(path))).toEqual(expected);
  });

  it('is in lowest terms', () => {
    for (const id of allIds) {
      const dyadic = dyadicValue(matrixOfPath(id));
      if (dyadic.infinity === undefined && dyadic.k > 0) {
        expect(Math.abs(dyadic.n) % 2).toBe(1);
      }
    }
  });

  it('is the average of the two bounds, where both are finite', () => {
    // a box's bounds are its columns: right (a, c) and left (b, d)
    const inside = nonRoot.filter((id) => /^[LR]+$/.test(id));
    for (const id of inside) {
      const [a, b, c, d] = matrixOfPath(id);
      if (c !== 0 && d !== 0) {
        const right = toNumber(dyadicValue([a, 0, c, 0]));
        const left = toNumber(dyadicValue([b, 0, d, 0]));
        expect(toNumber(dyadicValue([a, b, c, d]))).toBeCloseTo((right + left) / 2);
      }
    }
  });
});

describe('christoffelWord', () => {
  it.each([
    [1, 1, 'xy', 1],
    [1, 2, 'xyy', 2],
    [2, 1, 'xxy', 1],
    [2, 3, 'xyxyy', 2],
    [3, 2, 'xxyxy', 3],
  ])('the pair (%i, %i) gives %s, split at %i', (u, v, word, split) => {
    expect(letters(u, v)).toBe(word);
    expect(christoffelWord(u, v).split).toBe(split);
  });

  it('has no split for a pair on an axis', () => {
    expect(christoffelWord(1, 0)).toEqual({ letters: [{ letter: 'x', negative: false }], split: null });
    expect(christoffelWord(0, 1)).toEqual({ letters: [{ letter: 'y', negative: false }], split: null });
  });

  it('splits where the path is closest to the line', () => {
    // the first factor ends at the lattice point (i, j) with v*i - u*j = 1
    for (const [u, v] of [[1, 1], [2, 3], [3, 2], [3, 5], [5, 3], [4, 7]]) {
      const { letters: word, split } = christoffelWord(u, v);
      const prefix = word.slice(0, split);
      const i = prefix.filter((l) => l.letter === 'x').length;
      const j = prefix.length - i;
      expect(v * i - u * j).toBe(1);
    }
  });

  it('takes |u| steps across and |v| steps up, for every box', () => {
    for (const id of allIds) {
      const [u, v] = sums(matrixOfPath(id));
      const word = christoffelWord(u, v).letters;
      expect(word.filter((l) => l.letter === 'x')).toHaveLength(Math.abs(u));
      expect(word.filter((l) => l.letter === 'y')).toHaveLength(Math.abs(v));
    }
  });

  it('marks letters negative by the sign of their coordinate', () => {
    expect(christoffelWord(-1, 1).letters).toEqual([
      { letter: 'x', negative: true },
      { letter: 'y', negative: false },
    ]);
    expect(christoffelWord(-1, -1).letters).toEqual([
      { letter: 'y', negative: true },
      { letter: 'x', negative: true },
    ]);
  });

  it('runs the path in reverse when v is negative', () => {
    expect(christoffelWord(1, -1)).toEqual({
      letters: [{ letter: 'y', negative: true }, { letter: 'x', negative: false }],
      split: 1,
    });
  });
});

describe('trail', () => {
  it('is only the center for the empty path', () => {
    expect(trail('', false, 3)).toEqual(['']);
  });

  it('undoes the newest move first, on either side', () => {
    expect(trail('LR', false, 3)).toEqual(['', 'r', 'rl']); // newest is the last letter
    expect(trail('RL', true, 3)).toEqual(['', 'r', 'rl']);  // newest is the first letter
  });

  it('stops at the depth', () => {
    expect(trail('LRL', false, 2)).toEqual(['', 'l', 'lr']);
  });

  it('reaches shorter and shorter paths when resolved against the center', () => {
    const path = 'LRL';
    for (const left of [false, true]) {
      trail(path, left, 6).forEach((id, k) => {
        const expected = left ? path.slice(k) : path.slice(0, path.length - k);
        expect(resolve(id, path, left).path).toBe(expected);
      });
    }
  });
});

describe('ribbon', () => {
  const space = { width: 72, height: 48 }; // a root 24 wide and 16 high

  it('links the root to the box up-left of it', () => {
    expect(ribbon('', 'r', space)).toEqual([[-6, 0], [0, -4], [-15, -12], [-18, -10]]);
  });

  it('tapers: the next link, between boxes half the size, is half as big', () => {
    expect(ribbon('r', 'rl', space)).toEqual([[-15, -12], [-18, -14], [-10.5, -18], [-9, -17]]);
  });
});

describe('stepId', () => {
  it.each([
    ['', 'R', 'r'],    // the old center is now behind you
    ['R', 'R', ''],    // the box you stepped to is the new center
    ['RL', 'R', 'L'],
    ['L', 'R', 'rL'],
  ])('the box %j after a step to %j is %j', (id, move, expected) => {
    expect(stepId(id, move)).toBe(expected);
  });

  it('is undone by stepping back', () => {
    for (const move of ['L', 'R', 'l', 'r']) {
      for (const id of allIds) expect(stepId(stepId(id, move), inverseKey(move))).toBe(id);
    }
  });
});

describe('stepIds', () => {
  it('has the old ball and the boxes one level past its edge that the step brings in', () => {
    const set = stepIds(3, 'R');
    expect(set).toHaveLength(53 + 27);
    expect(set.every((id) => id.length <= 4)).toBe(true);
  });

  it('contains exactly the new ball once stepped', () => {
    const after = stepIds(3, 'R').map((id) => stepId(id, 'R')).filter((id) => id.length <= 3);
    expect(after).toHaveLength(allIds.length);
    expect(new Set(after)).toEqual(new Set(allIds));
  });
});

describe('geometryDuring', () => {
  const fields = ['x', 'y', 'w', 'h'];

  it('starts at the layout before the step and ends at the layout after it', () => {
    for (const move of ['L', 'R', 'l', 'r']) {
      for (const id of stepIds(3, move)) {
        const start = geometryDuring(id, move, 0, SPACE);
        const end = geometryDuring(id, move, 1, SPACE);
        for (const f of fields) {
          expect(start[f]).toBeCloseTo(geometry(id, SPACE)[f]);
          expect(end[f]).toBeCloseTo(geometry(stepId(id, move), SPACE)[f]);
        }
      }
    }
  });

  it('changes a size by the same ratio at every point of the step', () => {
    // geometric, not linear: halfway is the geometric mean of the two sizes
    const mid = geometryDuring('RL', 'R', 0.5, SPACE);
    expect(mid.w).toBeCloseTo(Math.sqrt(geometry('RL', SPACE).w * geometry('L', SPACE).w));
  });

  it('keeps every box meeting its parent corner to corner throughout the step', () => {
    for (const t of [0, 0.25, 0.5, 0.75, 1]) {
      for (const id of stepIds(3, 'R').filter((i) => i.length > 0)) {
        const g = generator(id.slice(-1));
        const p = geometryDuring(id.slice(0, -1), 'R', t, SPACE);
        const c = geometryDuring(id, 'R', t, SPACE);
        expect(p.x + g.dx * p.w / 2).toBeCloseTo(c.x - g.dx * c.w / 2);
        expect(p.y + g.dy * p.h / 2).toBeCloseTo(c.y - g.dy * c.h / 2);
      }
    }
  });
});

describe('ribbonBetween', () => {
  it('links the same four points whichever box is called the parent', () => {
    const near = geometry('', SPACE);
    const far = geometry('r', SPACE);
    const sorted = (quad) => quad.map((point) => point.join(',')).sort();
    expect(sorted(ribbonBetween(near, far, 'r'))).toEqual(sorted(ribbonBetween(far, near, 'R')));
  });
});
