// Rendering. The math and geometry come from logic.js and labels.js;
// this file only turns them into SVG.

import {
  buildTree,
  extend,
  layoutTree,
} from './logic.js';

import {
  matrixLabel, matrixExplanation,
  rationalLabel, rationalExplanation,
  dyadicRationalLabel, dyadicRationalExplanation,
  continuedFractionShorthandLabel, continuedFractionShorthandExplanation,
  continuedFractionLabel, continuedFractionExplanation,
  christoffelWordLabel, christoffelWordExplanation,
} from './labels.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const MAX_DEPTH = 3;
const CORNER = 0.08;        // corner radius, as a fraction of a box's shorter side
const FILL = 0.8;           // fraction of its box a label may occupy
const BASE_FONT_SIZE = 100; // only used for measuring; the result doesn't depend on it

// A view is a name, a function from a node to MathML, and one that explains that label.
// The button cycles through the views; holding Space shows the explanation.
const VIEWS = [
  { name: 'Matrices', label: matrixLabel, explanation: matrixExplanation },
  { name: 'Rationals', label: rationalLabel, explanation: rationalExplanation },
  { name: 'Dyadic rationals', label: dyadicRationalLabel, explanation: dyadicRationalExplanation },
  {
    name: 'Continued fractions',
    label: continuedFractionShorthandLabel,
    explanation: continuedFractionShorthandExplanation,
  },
  {
    name: 'Nested continued fractions',
    label: continuedFractionLabel,
    explanation: continuedFractionExplanation,
  },
  { name: 'Christoffel words', label: christoffelWordLabel, explanation: christoffelWordExplanation },
];

// ---------- state ----------

let path = [];                                           // the centre's word from the identity
let tree = buildTree({ maxDepth: MAX_DEPTH, center: path });
let nodes = [];                                          // `tree` with positions, for the current size

const explainTree = buildTree({ maxDepth: MAX_DEPTH });
let explainNodes = [];                                   // `explainTree` with positions

let viewIndex = 0;
let explaining = false;                          // true while Space is held

// ---------- scene ----------

const svg = document.getElementById('tree');

const viewMenu = document.getElementById('view');
viewMenu.replaceChildren(...VIEWS.map(({ name }, i) => new Option(name, i)));
viewMenu.value = viewIndex;

function svgEl(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [name, val] of Object.entries(attrs)) el.setAttribute(name, val);
  return el;
}

const boxLayer = svgEl('g');
const labelLayer = svgEl('g');
svg.append(boxLayer, labelLayer);

// ---------- labels ----------

// A foreignObject the size of the node, holding one label. One function serves every view.
function mathLabel(n, markup) {
  const box = svgEl('foreignObject', {
    x: n.x - n.w / 2, y: n.y - n.h / 2, width: n.w, height: n.h,
  });
  box.innerHTML = `<div class="math">${markup}</div>`;
  return box;
}

// Sets the label's font size so its <math> fills FILL of the box, whatever the label is.
// It needs the box to be in the document, so call it after appending.
function fitToBox(box) {
  const text = box.querySelector('.math');
  text.style.fontSize = `${BASE_FONT_SIZE}px`;
  const slot = box.getBoundingClientRect();
  const content = box.querySelector('math').getBoundingClientRect();
  if (!content.width || !content.height) return;
  const scale = FILL * Math.min(slot.width / content.width, slot.height / content.height);
  text.style.fontSize = `${BASE_FONT_SIZE * scale}px`;
}

function fitLabels() {
  labelLayer.querySelectorAll('foreignObject').forEach(fitToBox);
}

// ---------- rendering ----------

function renderBoxes() {
  boxLayer.replaceChildren(...nodes.map((n) => svgEl('rect', {
    class: 'box',
    x: n.x - n.w / 2, y: n.y - n.h / 2, width: n.w, height: n.h,
    rx: Math.min(n.w, n.h) * CORNER,
  })));
}

function renderLabels() {
  const { name, label, explanation } = VIEWS[viewIndex];
  const [shown, describe] = explaining ? [explainNodes, explanation] : [nodes, label];
  labelLayer.replaceChildren(...shown.map((n) => mathLabel(n, describe(n))));
  fitLabels();
  viewMenu.options[viewIndex].text = explaining ? `${name} (explained)` : name;
}

// Lays the tree out in the SVG's own pixels, so the space it divides is exactly
// the space on screen, and redoes it whenever the window changes size.
function render() {
  const { width, height } = svg.getBoundingClientRect();
  if (!width || !height) return;
  nodes = layoutTree(tree, { width, height }).nodes;
  explainNodes = layoutTree(explainTree, { width, height }).nodes;
  svg.setAttribute('viewBox', `${-width / 2} ${-height / 2} ${width} ${height}`);
  renderBoxes();
  renderLabels();
}

function setExplaining(value) {
  if (explaining === value) return; // key repeat while Space is held does nothing
  explaining = value;
  renderLabels();
}

// ---------- wiring ----------

viewMenu.addEventListener('change', () => {
  viewIndex = Number(viewMenu.value);
  viewMenu.blur(); // give the keyboard back to the tree
  renderLabels();
});

new ResizeObserver(render).observe(svg); // also fires once at start
document.fonts.ready.then(fitLabels);    // the math font loads late; measure again once it has

// Each key moves toward the neighbouring box in that direction. L and R are drawn below
// the centre; their inverses are drawn above, with R⁻¹ up-left and L⁻¹ up-right.
const MOVES = { ArrowLeft: 'L', ArrowRight: 'R' };
const SHIFT_MOVES = { ArrowLeft: 'r', ArrowRight: 'l' };

document.addEventListener('keydown', (event) => {
  if (event.code === 'Space') {
    event.preventDefault();
    setExplaining(true);
    return;
  }
  const move = (event.shiftKey ? SHIFT_MOVES : MOVES)[event.key];
  if (!move) return;
  event.preventDefault();
  path = extend(path, move);
  tree = buildTree({ maxDepth: MAX_DEPTH, center: path });
  render();
});

document.addEventListener('keyup', (event) => {
  if (event.code !== 'Space') return;
  event.preventDefault();
  setExplaining(false);
});

window.addEventListener('blur', () => setExplaining(false)); // no keyup if the window loses focus
