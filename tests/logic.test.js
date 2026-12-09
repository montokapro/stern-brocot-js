import { describe, it, expect } from 'vitest';
import {
  IDENTITY, GENERATORS, INVERSE_OF, multiply, determinant,
  buildTree, layoutTree, cornerOf,
} from '../src/logic.js';

const tree = buildTree({ maxDepth: 3 });
const find = (id) => tree.nodes.find((n) => n.id === id);

describe('generators', () => {
  it('each inverse undoes its generator', () => {
    GENERATORS.forEach((g, i) => {
      expect(multiply(g.matrix, GENERATORS[INVERSE_OF[i]].matrix)).toEqual(IDENTITY);
    });
  });

  it('every generator has determinant 1', () => {
    GENERATORS.forEach((g) => expect(determinant(g.matrix)).toBe(1));
  });
});

describe('buildTree', () => {
  it('has 1, 4, 12 and 36 nodes at depths 0 to 3', () => {
    const counts = [0, 0, 0, 0];
    tree.nodes.forEach((n) => counts[n.depth]++);
    expect(counts).toEqual([1, 4, 12, 36]);
  });

  it('never undoes the previous move', () => {
    for (const n of tree.nodes) {
      for (let i = 1; i < n.word.length; i++) {
        const prev = GENERATORS.findIndex((g) => g.key === n.word[i - 1]);
        const next = GENERATORS.findIndex((g) => g.key === n.word[i]);
        expect(next).not.toBe(INVERSE_OF[prev]);
      }
    }
  });

  it('keeps determinant 1 everywhere', () => {
    tree.nodes.forEach((n) => expect(determinant(n.matrix)).toBe(1));
  });
});

describe('layoutTree', () => {
  const laid = layoutTree(tree, { rootWidth: 400, aspect: 0.72 });

  it('halves the size at every step', () => {
    for (const n of laid.nodes) expect(n.w).toBeCloseTo(400 / 2 ** n.depth);
  });

  it('meets each child to its parent at a shared corner', () => {
    for (const e of laid.edges) {
      const parent = laid.byId.get(e.from);
      const child = laid.byId.get(e.to);
      const g = GENERATORS[e.via];
      const tip = cornerOf(parent, e.via);
      expect(tip.x).toBeCloseTo(child.x - g.dx * child.w / 2);
      expect(tip.y).toBeCloseTo(child.y - g.dy * child.h / 2);
    }
  });

  it('never overlaps two boxes', () => {
    const { nodes } = laid;
    for (let i = 0; i < nodes.length; i++) {
      for (let j = i + 1; j < nodes.length; j++) {
        const a = nodes[i];
        const b = nodes[j];
        const overlapX = (a.w + b.w) / 2 - Math.abs(a.x - b.x);
        const overlapY = (a.h + b.h) / 2 - Math.abs(a.y - b.y);
        expect(overlapX > 1e-9 && overlapY > 1e-9).toBe(false);
      }
    }
  });
});

it('keeps every box strictly inside the space', () => {
  for (const n of laid.nodes) {
    expect(Math.abs(n.x) + n.w / 2).toBeLessThan(1200 / 2);
    expect(Math.abs(n.y) + n.h / 2).toBeLessThan(900 / 2);
  }
});

const dy = (id) => dyadicValue(find(id).matrix);
expect(dy('e')).toEqual({ n: 1, k: 0 });
expect(dy('L')).toEqual({ n: 1, k: 1 });
expect(dy('LR')).toEqual({ n: 3, k: 2 });
expect(dy('RL')).toEqual({ n: 3, k: 1 });
expect(dy('LrL')).toEqual({ n: -1, k: 0 });
expect(dy('l')).toEqual({ infinity: 1 });

expect(christoffelWord(2, 3).letters.map((l) => l.letter).join('')).toBe('xyxyy');
expect(christoffelWord(2, 3).split).toBe(2);
expect(christoffelWord(1, 1)).toEqual({
  letters: [{ letter: 'x', negative: false }, { letter: 'y', negative: false }],
  split: 1,
});
expect(christoffelWord(1, 0).split).toBeNull();
expect(christoffelWord(1, -1).letters).toEqual([
  { letter: 'y', negative: true },
  { letter: 'x', negative: false },
]);

expect(extend(['R'], 'r')).toEqual([]);                      // moving back cancels
expect(extend(['R'], 'L')).toEqual(['R', 'L']);
const moved = buildTree({ maxDepth: 3, center: ['R'] });
expect(moved.nodes.find((n) => n.id === 'R').matrix).toEqual(R_MATRIX);
expect(moved.nodes.find((n) => n.id === 'e').matrix).toEqual(IDENTITY); // the way back
expect(moved.nodes).toHaveLength(53);

expect(pathTerms([])).toEqual([]);
expect(pathTerms(['R'])).toEqual([1]);
expect(pathTerms(['L'])).toEqual([0, 1]);
expect(pathTerms(['l'])).toEqual([0, -1]);
expect(pathTerms(['r', 'L', 'L'])).toEqual([-1, 2]);
expect(continuedFractionTerms(['L', 'R'])).toEqual([0, 1, 2]); // 2/3
expect(continuedFractionTerms([])).toEqual([1]);
