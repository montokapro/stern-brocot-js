// Rendering. The math and geometry come from logic.js and labels.js;
// this file only turns them into SVG.

import { extend, geometry, ids, resolve } from './logic.js';

import {
  pathLabel, pathExplanation,
  matrixLabel, matrixExplanation,
  rationalLabel, rationalExplanation,
  dyadicRationalLabel, dyadicRationalExplanation,
  continuedFractionShorthandLabel, continuedFractionShorthandExplanation,
  continuedFractionLabel, continuedFractionExplanation,
  christoffelWordLabel, christoffelWordExplanation,
} from './labels.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const DEPTH = 3;
const CORNER = 0.08;        // corner radius, as a fraction of a box's shorter side
const FILL = 0.8;           // fraction of its box a label may occupy
const BASE_FONT_SIZE = 100; // only used for measuring; the result doesn't depend on it

// A view is a name, a function from a node to MathML, and one that explains that label.
// The menu picks the view; holding Space shows the explanation.
const VIEWS = [
  { name: 'Paths', label: pathLabel, explanation: pathExplanation },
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

const boxIds = ids(DEPTH);                                // which boxes there are
const resolveAll = (center) => new Map(boxIds.map((id) => [id, resolve(id, center)]));

// Explanations don't depend on where the center is, so they are resolved once against the
// identity and never change when you move.
const explainNodes = resolveAll('');

let center = '';                    // the center's path from the identity
let nodes = resolveAll(center);     // what each box shows, for the current center
let boxes = [];                     // where each box goes, for the current size: { id, x, y, w, h }
let viewIndex = 0;
let explaining = false;             // true while Space is held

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

// A foreignObject the size of the box, holding one label. One function serves every view.
function mathLabel(box, markup) {
  const slot = svgEl('foreignObject', {
    x: box.x - box.w / 2, y: box.y - box.h / 2, width: box.w, height: box.h,
  });
  slot.innerHTML = `<div class="math">${markup}</div>`;
  return slot;
}

// Sets the label's font size so its <math> fills FILL of the box, whatever the label is.
// It needs the box to be in the document, so call it after appending.
function fitToBox(slot) {
  const text = slot.querySelector('.math');
  text.style.fontSize = `${BASE_FONT_SIZE}px`;
  const room = slot.getBoundingClientRect();
  const content = slot.querySelector('math').getBoundingClientRect();
  if (!content.width || !content.height) return;
  const scale = FILL * Math.min(room.width / content.width, room.height / content.height);
  text.style.fontSize = `${BASE_FONT_SIZE * scale}px`;
}

function fitLabels() {
  labelLayer.querySelectorAll('foreignObject').forEach(fitToBox);
}

// ---------- rendering ----------

function renderBoxes() {
  boxLayer.replaceChildren(...boxes.map((box) => svgEl('rect', {
    class: 'box',
    x: box.x - box.w / 2, y: box.y - box.h / 2, width: box.w, height: box.h,
    rx: Math.min(box.w, box.h) * CORNER,
  })));
}

function renderLabels() {
  const { name, label, explanation } = VIEWS[viewIndex];
  const [data, describe] = explaining ? [explainNodes, explanation] : [nodes, label];
  labelLayer.replaceChildren(...boxes.map((box) => mathLabel(box, describe(data.get(box.id)))));
  fitLabels();
  viewMenu.options[viewIndex].text = explaining ? `${name} (explained)` : name;
}

// Lays the boxes out in the SVG's own pixels, so the space they divide is exactly the space
// on screen, and redoes it whenever the window changes size.
function render() {
  const { width, height } = svg.getBoundingClientRect();
  if (!width || !height) return;
  boxes = boxIds.map((id) => ({ id, ...geometry(id, { width, height }) }));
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
// the center; their inverses are drawn above, with R⁻¹ up-left and L⁻¹ up-right.
const MOVES = { ArrowLeft: 'L', ArrowRight: 'R' };
const SHIFT_MOVES = { ArrowLeft: 'r', ArrowRight: 'l' };

document.addEventListener('keydown', (event) => {
  if (event.code === 'Space') {
    event.preventDefault(); // no page scroll, and a focused menu doesn't open
    setExplaining(true);
    return;
  }
  const move = (event.shiftKey ? SHIFT_MOVES : MOVES)[event.key];
  if (!move) return;
  event.preventDefault();
  center = extend(center, move);
  nodes = resolveAll(center);
  renderLabels(); // the boxes don't depend on the center, so there is no new layout
});

document.addEventListener('keyup', (event) => {
  if (event.code !== 'Space') return;
  event.preventDefault();
  setExplaining(false);
});

window.addEventListener('blur', () => setExplaining(false)); // no keyup if the window loses focus
