// Tests for logic.js, in the order the file reads: matrices, moves and generators, the three
// layers (ids, geometry, resolve), the trail, stepping, then the values built on paths.

import { describe, it, expect } from 'vitest';
import {
  // matrices
  IDENTITY, multiply, determinant,
  // moves and generators
  MOVES, STANDARD, STANDARD_GENERATORS, MAX_ENTRY,
  isGenerator, inverse, makeGenerators, inverseKey, extend, matrixOfPath,
  // the three layers
  ids, geometry, resolve, inDirection,
  // the trail and stepping
  trail, ribbon, ribbonBetween, stepId, stepIds, geometryDuring,
  // values
  pathRuns, pathTerms, continuedFractionTerms, dyadicValue, christoffelWord,
} from '../src/logic.js';

// ---------- fixtures ----------

const SPACE = { width: 1200, height: 900 };
const DEPTH = 3;

// An independent table of each move's inverse, so that inverseKey is checked against it
// and not against itself. Everything else in this file uses this table, not inverseKey.
const INVERSES = { L: 'l', l: 'L', R: 'r', r: 'R' };

// Matrices that can be generators, including a determinant of -1.
const VALID_GENERATORS = [
  [1, 0, 1, 1], [1, 1, 0, 1], [0, 1, 1, 0], [1, 1, 0, -1], [2, 1, 1, 1], [1, -1, 1, 0],
];

const allIds = ids(DEPTH);
const nonRoot = allIds.filter((id) => id.length > 0);

const moveFor = (key) => MOVES.find((m) => m.key === key);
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

// ---------- moves and generators ----------

describe('MOVES', () => {
  it('are L, R and their inverses, once each', () => {
    expect(MOVES.map((m) => m.key).sort()).toEqual(['L', 'R', 'l', 'r']);
  });

  it.each(['L', 'R'])('draws %s and its inverse in opposite directions', (key) => {
    const forward = moveFor(key);
    const back = moveFor(INVERSES[key]);
    expect([back.dx, back.dy]).toEqual([-forward.dx, -forward.dy]);
  });
});

describe('inverseKey', () => {
  it.each(Object.entries(INVERSES))('maps %s to %s', (key, expected) => {
    expect(inverseKey(key)).toBe(expected);
  });
});

describe('isGenerator', () => {
  it.each(VALID_GENERATORS)('accepts [%i %i; %i %i]', (a, b, c, d) => {
    expect(isGenerator([a, b, c, d])).toBe(true);
  });

  it('rejects a determinant other than 1 or -1', () => {
    expect(isGenerator([2, 0, 0, 1])).toBe(false);
    expect(isGenerator([1, 1, 1, 1])).toBe(false);
  });

  it('rejects entries that are not small integers', () => {
    expect(isGenerator([0.5, 0, 0, 2])).toBe(false);
    expect(isGenerator([MAX_ENTRY + 1, MAX_ENTRY, 1, 1])).toBe(false); // determinant 1
    expect(isGenerator([NaN, 0, 0, 1])).toBe(false);
  });

  it('rejects the wrong shape', () => {
    expect(isGenerator([1, 0, 0])).toBe(false);
    expect(isGenerator('1,0,0,1')).toBe(false);
    expect(isGenerator(null)).toBe(false);
  });
});

describe('inverse', () => {
  it.each(VALID_GENERATORS)('is a two-sided inverse of [%i %i; %i %i]', (a, b, c, d) => {
    const m = [a, b, c, d];
    expect(multiply(m, inverse(m))).toEqual(IDENTITY);
    expect(multiply(inverse(m), m)).toEqual(IDENTITY);
  });

  it('never returns -0', () => {
    for (const m of VALID_GENERATORS) expect(inverse(m).some((x) => Object.is(x, -0))).toBe(false);
  });
});

describe('STANDARD_GENERATORS', () => {
  it('are L = [1 0; 1 1] and R = [1 1; 0 1], with the inverses derived', () => {
    expect(STANDARD_GENERATORS.L).toEqual([1, 0, 1, 1]);
    expect(STANDARD_GENERATORS.R).toEqual([1, 1, 0, 1]);
    expect(STANDARD_GENERATORS.l).toEqual([1, 0, -1, 1]);
    expect(STANDARD_GENERATORS.r).toEqual([1, -1, 0, 1]);
  });

  it('are built from STANDARD', () => {
    expect(STANDARD_GENERATORS).toEqual(makeGenerators(STANDARD.L, STANDARD.R));
  });

  it('all have determinant 1', () => {
    for (const key of Object.keys(INVERSES)) {
      expect(determinant(STANDARD_GENERATORS[key])).toBe(1);
    }
  });

  it.each(Object.keys(INVERSES))('%s and its inverse cancel in either order', (key) => {
    const m = STANDARD_GENERATORS[key];
    const back = STANDARD_GENERATORS[INVERSES[key]];
    expect(multiply(m, back)).toEqual(IDENTITY);
    expect(multiply(back, m)).toEqual(IDENTITY);
  });
});

describe('extend', () => {
  it('appends a move to the back', () => {
    expect(extend('', 'L', false)).toBe('L');
    expect(extend('R', 'L', false)).toBe('RL');
    expect(extend('R', 'R', false)).toBe('RR');
  });

  it('prepends a move to the front', () => {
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
    expect(matrixOfPath('', STANDARD_GENERATORS)).toEqual(IDENTITY);
  });

  it('gives the generator for a single move', () => {
    for (const key of Object.keys(INVERSES)) {
      expect(matrixOfPath(key, STANDARD_GENERATORS)).toEqual(STANDARD_GENERATORS[key]);
    }
  });

  it('multiplies the moves left to right', () => {
    expect(matrixOfPath('LR', STANDARD_GENERATORS)).toEqual([1, 1, 1, 2]);
    expect(matrixOfPath('RL', STANDARD_GENERATORS)).toEqual([2, 1, 1, 1]);
    expect(matrixOfPath('LRl', STANDARD_GENERATORS))
      .toEqual(multiply(matrixOfPath('LR', STANDARD_GENERATORS), STANDARD_GENERATORS.l));
  });

  it('gives the identity for a move followed by its inverse', () => {
    expect(matrixOfPath('Rr', STANDARD_GENERATORS)).toEqual(IDENTITY);
    expect(matrixOfPath('lL', STANDARD_GENERATORS)).toEqual(IDENTITY);
  });

  it('has determinant 1 for every box', () => {
    for (const id of allIds) {
      expect(determinant(matrixOfPath(id, STANDARD_GENERATORS))).toBe(1);
    }
  });

  it('reaches six matrices by two paths each, by the braid relations', () => {
    // L R⁻¹ L = R⁻¹ L R⁻¹ and R L⁻¹ R = L⁻¹ R L⁻¹, and their consequences
    const byMatrix = new Map();
    for (const id of allIds) {
      const key = matrixOfPath(id, STANDARD_GENERATORS).join(',');
      byMatrix.set(key, [...(byMatrix.get(key) ?? []), id]);
    }
    const groups = [...byMatrix.values()].filter((g) => g.length > 1).map((g) => g.sort());
    expect(groups).toHaveLength(6);
    groups.forEach((g) => expect(g).toHaveLength(2));
    expect(groups).toContainEqual(['LrL', 'rLr']);
    expect(groups).toContainEqual(['RlR', 'lRl']);
  });

  describe('with other generators', () => {
    const swapped = makeGenerators(STANDARD.R, STANDARD.L);

    it('uses the given matrices for the same letters', () => {
      expect(matrixOfPath('L', swapped)).toEqual(STANDARD.R);
      expect(matrixOfPath('lr', swapped))
        .toEqual(multiply(inverse(STANDARD.R), inverse(STANDARD.L)));
    });

    it('keeps determinant 1 or -1 for every box', () => {
      const flip = makeGenerators([0, 1, 1, 0], STANDARD.R);
      for (const id of allIds) {
        expect(Math.abs(determinant(matrixOfPath(id, flip)))).toBe(1);
      }
    });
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
      const { dx, dy } = moveFor(id.slice(-1));
      const parent = geometry(id.slice(0, -1), SPACE);
      const child = geometry(id, SPACE);
      expect(parent.x + dx * parent.w / 2).toBeCloseTo(child.x - dx * child.w / 2);
      expect(parent.y + dy * parent.h / 2).toBeCloseTo(child.y - dy * child.h / 2);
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

describe('resolve when appending', () => {
  it('is the id itself when the center is the identity', () => {
    for (const id of allIds) {
      expect(resolve(id, '', false, STANDARD_GENERATORS)).toEqual({
        path: id, matrix: matrixOfPath(id, STANDARD_GENERATORS), prepend: false,
      });
    }
  });

  it('cancels moves against the center', () => {
    expect(resolve('r', 'R', false, STANDARD_GENERATORS))
      .toEqual({ path: '', matrix: IDENTITY, prepend: false });
    expect(resolve('lR', 'RL', false, STANDARD_GENERATORS).path).toBe('RR');
  });

  it('appends moves that do not cancel', () => {
    expect(resolve('LR', 'RL', false, STANDARD_GENERATORS).path).toBe('RLLR');
    expect(resolve('L', 'R', false, STANDARD_GENERATORS).matrix).toEqual([2, 1, 1, 1]);
  });

  it("multiplies the center's matrix by the box's, even where moves cancel", () => {
    const center = 'RL';
    for (const id of allIds) {
      expect(resolve(id, center, false, STANDARD_GENERATORS).matrix).toEqual(multiply(
        matrixOfPath(center, STANDARD_GENERATORS),
        matrixOfPath(id, STANDARD_GENERATORS),
      ));
    }
  });

  it('always gives a reduced path', () => {
    for (const id of allIds) {
      expect(resolve(id, 'RLr', false, STANDARD_GENERATORS).path).not.toMatch(/Ll|lL|Rr|rR/);
    }
  });
});

describe('resolve when prepending', () => {
  it('is the id reversed when the center is the identity, because each move is prepended', () => {
    for (const id of allIds) {
      expect(resolve(id, '', true, STANDARD_GENERATORS)).toEqual({
        path: reversed(id), matrix: matrixOfPath(reversed(id), STANDARD_GENERATORS), prepend: true,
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
    const node = resolve(id, '', true, STANDARD_GENERATORS);
    expect(node.path).toBe(path);
    expect(sums(node.matrix)).toEqual(rational);
  });

  it('prepends moves to the center', () => {
    expect(resolve('R', 'RL', true, STANDARD_GENERATORS).path).toBe('RRL');
    expect(resolve('LR', 'RL', true, STANDARD_GENERATORS).path).toBe('RLRL');
  });

  it('cancels moves against the front of the center', () => {
    expect(resolve('r', 'R', true, STANDARD_GENERATORS))
      .toEqual({ path: '', matrix: IDENTITY, prepend: true });
    expect(resolve('r', 'RL', true, STANDARD_GENERATORS).path).toBe('L');
  });

  it("multiplies the box's matrix by the center's, even where moves cancel", () => {
    const center = 'RL';
    for (const id of allIds) {
      expect(resolve(id, center, true, STANDARD_GENERATORS).matrix).toEqual(multiply(
        matrixOfPath(reversed(id), STANDARD_GENERATORS),
        matrixOfPath(center, STANDARD_GENERATORS),
      ));
    }
  });

  it('always gives a reduced path', () => {
    for (const id of allIds) {
      expect(resolve(id, 'RLr', true, STANDARD_GENERATORS).path).not.toMatch(/Ll|lL|Rr|rR/);
    }
  });

  it('keeps the same matrix for the center when the side flips', () => {
    // a path is in product order, so flipping the side reinterprets nothing
    expect(resolve('', 'RLr', true, STANDARD_GENERATORS).matrix)
      .toEqual(resolve('', 'RLr', false, STANDARD_GENERATORS).matrix);
  });
});

describe('resolve with other generators', () => {
  const swapped = makeGenerators(STANDARD.R, STANDARD.L);

  it.each([false, true])('uses them on either side (prepend: %s)', (prepend) => {
    expect(resolve('L', '', prepend, swapped).matrix).toEqual(STANDARD.R);
    expect(resolve('l', 'L', prepend, swapped)).toEqual({ path: '', matrix: IDENTITY, prepend });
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

// ---------- the trail ----------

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
    for (const prepend of [false, true]) {
      trail(path, prepend, 6).forEach((id, k) => {
        const expected = prepend ? path.slice(k) : path.slice(0, path.length - k);
        expect(resolve(id, path, prepend, STANDARD_GENERATORS).path).toBe(expected);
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

describe('ribbonBetween', () => {
  it('links the same four points whichever box is called the parent', () => {
    const near = geometry('', SPACE);
    const far = geometry('r', SPACE);
    const sorted = (quad) => quad.map((point) => point.join(',')).sort();
    expect(sorted(ribbonBetween(near, far, 'r'))).toEqual(sorted(ribbonBetween(far, near, 'R')));
  });
});

// ---------- stepping ----------

describe('stepId', () => {
  it.each([
    ['', 'R', 'r'],    // the old center is now behind you
    ['R', 'R', ''],    // the box you stepped to is the new center
    ['RL', 'R', 'L'],
    ['L', 'R', 'rL'],
  ])('the box %j after a step to %j is %j', (id, step, expected) => {
    expect(stepId(id, step)).toBe(expected);
  });

  it('is undone by stepping back', () => {
    for (const step of Object.keys(INVERSES)) {
      for (const id of allIds) expect(stepId(stepId(id, step), INVERSES[step])).toBe(id);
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
    for (const step of Object.keys(INVERSES)) {
      for (const id of stepIds(3, step)) {
        const start = geometryDuring(id, step, 0, SPACE);
        const end = geometryDuring(id, step, 1, SPACE);
        for (const f of fields) {
          expect(start[f]).toBeCloseTo(geometry(id, SPACE)[f]);
          expect(end[f]).toBeCloseTo(geometry(stepId(id, step), SPACE)[f]);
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
        const { dx, dy } = moveFor(id.slice(-1));
        const p = geometryDuring(id.slice(0, -1), 'R', t, SPACE);
        const c = geometryDuring(id, 'R', t, SPACE);
        expect(p.x + dx * p.w / 2).toBeCloseTo(c.x - dx * c.w / 2);
        expect(p.y + dy * p.h / 2).toBeCloseTo(c.y - dy * c.h / 2);
      }
    }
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
    expect(sums(matrixOfPath(path, STANDARD_GENERATORS))).toEqual(expected);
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
    for (const prepend of [false, true]) {
      for (const id of allIds) {
        const { path, matrix } = resolve(id, '', prepend, STANDARD_GENERATORS);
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
    expect(dyadicValue(matrixOfPath(path, STANDARD_GENERATORS))).toEqual(expected);
  });

  it('is in lowest terms', () => {
    for (const id of allIds) {
      const dyadic = dyadicValue(matrixOfPath(id, STANDARD_GENERATORS));
      if (dyadic.infinity === undefined && dyadic.k > 0) {
        expect(Math.abs(dyadic.n) % 2).toBe(1);
      }
    }
  });

  it('is the average of the two bounds, where both are finite', () => {
    // a box's bounds are its columns: right (a, c) and left (b, d)
    const inside = nonRoot.filter((id) => /^[LR]+$/.test(id));
    for (const id of inside) {
      const [a, b, c, d] = matrixOfPath(id, STANDARD_GENERATORS);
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
      const [u, v] = sums(matrixOfPath(id, STANDARD_GENERATORS));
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
