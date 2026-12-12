// Rendering. The math and geometry come from logic.js and labels.js;
// this file only turns them into SVG.

import { extend, geometry, ids, inDirection, resolve } from './logic.js';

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
const MAX_DEPTH = 5; // the menu's limit: 1 + 4(3^d - 1)/2 boxes, so 5, 17, 53, 161, 485 for d = 1..5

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

// The directions: Down is the Stern-Brocot half (L and R), Up its inverses (L⁻¹ and R⁻¹).
// In a direction the left and right arrows move the center within it, and boxes outside it
// dim. In Both nothing dims and the arrows do nothing.
const DIRECTIONS = [
  { value: 'both', name: 'Both' },
  { value: 'down', name: 'Down' },
  { value: 'up', name: 'Up' },
];
const MOVES = {
  down: { ArrowLeft: 'L', ArrowRight: 'R' },
  up: { ArrowLeft: 'r', ArrowRight: 'l' },   // R⁻¹ is drawn up-left, L⁻¹ up-right
};
const HOLD_KEYS = { ArrowDown: 'down', ArrowUp: 'up' };

// Where the page starts. A preset is a different START: Stern-Brocot is
// { view: 'Rationals', center: '', direction: 'down', depth: 3 }.
const START = { view: 'Paths', center: '', direction: 'both', depth: 3 };

// ---------- state ----------

let depth = START.depth;
let boxIds = ids(depth);                                  // which boxes there are
const resolveAll = (center) => new Map(boxIds.map((id) => [id, resolve(id, center)]));

// Explanations don't depend on where the center is, so they are resolved once against the
// identity and never change when you move. They change only with the depth.
let explainNodes = resolveAll('');

let center = START.center;          // the center's path from the identity
let nodes = resolveAll(center);     // what each box shows, for the current center
let boxes = [];                     // where each box goes, for the current size: { id, x, y, w, h }
let viewIndex = VIEWS.findIndex(({ name }) => name === START.view);
let rest = START.direction;         // the direction menu's setting
const held = [];                    // directions whose keys are down, most recent last
let explainLatched = false;         // the Explain button
let spaceHeld = false;              // Space is down
const explaining = () => explainLatched || spaceHeld;

// A held key overrides the menu's setting until it is released.
const direction = () => held[held.length - 1] ?? rest;

// ---------- scene ----------

const svg = document.getElementById('tree');
const viewMenu = document.getElementById('view');
const directionMenu = document.getElementById('direction');
const depthMenu = document.getElementById('depth');
const explainButton = document.getElementById('explain');
viewMenu.replaceChildren(...VIEWS.map(({ name }, i) => new Option(name, i)));
viewMenu.value = viewIndex;
directionMenu.replaceChildren(...DIRECTIONS.map(({ value, name }) => new Option(name, value)));
directionMenu.value = rest;
depthMenu.replaceChildren(
  ...Array.from({ length: MAX_DEPTH }, (_, i) => new Option(`Depth ${i + 1}`, i + 1)),
);
depthMenu.value = depth;

function svgEl(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [name, val] of Object.entries(attrs)) el.setAttribute(name, val);
  return el;
}

const boxLayer = svgEl('g');
const labelLayer = svgEl('g', { 'pointer-events': 'none' });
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

function fitLabels() {
  const slots = [...labelLayer.querySelectorAll('foreignObject')];
  const text = slots.map((slot) => slot.querySelector('.math'));
  text.forEach((el) => { el.style.fontSize = `${BASE_FONT_SIZE}px`; });     // all writes
  const sizes = slots.map((slot) => [
    slot.getBoundingClientRect(),
    slot.querySelector('math').getBoundingClientRect(),
  ]);                                                                        // all reads
  sizes.forEach(([room, content], i) => {                                    // all writes
    if (!content.width || !content.height) return;
    const scale = FILL * Math.min(room.width / content.width, room.height / content.height);
    text[i].style.fontSize = `${BASE_FONT_SIZE * scale}px`;
  });
}

// ---------- rendering ----------

function renderBoxes() {
  boxLayer.replaceChildren(...boxes.map((box) => svgEl('rect', {
    class: 'box',
    'data-id': box.id,
    x: box.x - box.w / 2, y: box.y - box.h / 2, width: box.w, height: box.h,
    rx: Math.min(box.w, box.h) * CORNER,
  })));
}

// Dims every box outside the active direction, along with its label. Both layers are built
// from `boxes` in the same order, so they line up by index.
function applyDim() {
  const active = direction();
  boxes.forEach(({ id }, i) => {
    const dim = !inDirection(id, active);
    boxLayer.children[i]?.classList.toggle('dim', dim);
    labelLayer.children[i]?.classList.toggle('dim', dim);
  });
}

function renderLabels() {
  const { name, label, explanation } = VIEWS[viewIndex];
  const [data, describe] = explaining() ? [explainNodes, explanation] : [nodes, label];
  labelLayer.replaceChildren(...boxes.map((box) => mathLabel(box, describe(data.get(box.id)))));
  fitLabels();
  applyDim();
  viewMenu.options[viewIndex].text = explaining() ? `${name} (explained)` : name;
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

function setSpaceHeld(value) {
  if (spaceHeld === value) return; // key repeat while Space is held does nothing
  spaceHeld = value;
  renderLabels();
}

function setDepth(value) {
  depth = value;
  boxIds = ids(depth);
  explainNodes = resolveAll('');
  nodes = resolveAll(center);
  render(); // a new set of boxes, so lay out and draw everything again
}

function setCenter(path) {
  if (path === center) return;
  center = path;
  nodes = resolveAll(center);
  renderLabels(); // the boxes don't depend on the center, so there is no new layout
}

// ---------- wiring ----------

depthMenu.addEventListener('change', () => {
  setDepth(Number(depthMenu.value));
  depthMenu.blur();
});

viewMenu.addEventListener('change', () => {
  viewIndex = Number(viewMenu.value);
  viewMenu.blur(); // give the keyboard back to the tree
  renderLabels();
});

directionMenu.addEventListener('change', () => {
  rest = directionMenu.value;
  directionMenu.blur();
  applyDim();
});

// Tapping or clicking a box moves the center there. Boxes dimmed by the current direction
// are not available, and do nothing.
boxLayer.addEventListener('click', (event) => {
  const { id } = event.target.dataset;
  if (id === undefined || !inDirection(id, direction())) return;
  setCenter(resolve(id, center).path);
});

explainButton.addEventListener('click', () => {
  explainLatched = !explainLatched;
  explainButton.setAttribute('aria-pressed', explainLatched);
  explainButton.blur(); // give the keyboard back to the tree
  renderLabels();
});

new ResizeObserver(render).observe(svg); // also fires once at start
document.fonts.ready.then(fitLabels);    // the math font loads late; measure again once it has

document.addEventListener('keydown', (event) => {
  if (event.code === 'Space') {
    event.preventDefault(); // no page scroll, and a focused menu doesn't open
    setSpaceHeld(true);
    return;
  }
  if (event.target instanceof HTMLSelectElement) return; // menus keep their own arrow keys

  const hold = HOLD_KEYS[event.key];
  if (hold) {
    event.preventDefault();
    if (!held.includes(hold)) {
      held.push(hold);
      applyDim();
    }
    return;
  }

  const move = MOVES[direction()]?.[event.key]; // in Both there is no entry, so nothing moves
  if (!move) return;
  event.preventDefault();
  setCenter(extend(center, move));
});

document.addEventListener('keyup', (event) => {
  if (event.code === 'Space') {
    event.preventDefault();
    setSpaceHeld(false);
    return;
  }
  const hold = HOLD_KEYS[event.key];
  if (hold && held.includes(hold)) {
    held.splice(held.indexOf(hold), 1);
    applyDim();
  }
});

window.addEventListener('blur', () => { // no keyup if the window loses focus
  held.length = 0;
  applyDim();
  setSpaceHeld(false);
});
