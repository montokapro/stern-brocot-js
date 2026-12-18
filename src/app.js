// Rendering and interaction. The math and geometry come from logic.js and labels.js, and the
// URL handling from url.js; this file wires them to the page.

import { extend, geometry, ids, inDirection, resolve, ribbon, trail } from './logic.js';
import { parseState, serializeState } from './url.js';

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
const MAX_DEPTH = 6;        // the depth menu's limit: 5, 17, 53, 161, 485, 1457 boxes
const CORNER = 0.08;        // corner radius, as a fraction of a box's shorter side
const FILL = 0.8;           // fraction of its box a label may occupy
const BASE_FONT_SIZE = 100; // only used for measuring; the result doesn't depend on it
const URL_DELAY = 250;      // ms of quiet before the URL is rewritten. Key repeat would
                            // otherwise exceed Safari's limit on replaceState calls

// A view is a name, a slug for the URL, a function from a node to MathML, and one that
// explains that label. The menu picks the view; holding Space shows the explanation.
const VIEWS = [
  { slug: 'paths', name: 'Paths', label: pathLabel, explanation: pathExplanation },
  { slug: 'matrices', name: 'Matrices', label: matrixLabel, explanation: matrixExplanation },
  { slug: 'rationals', name: 'Rationals', label: rationalLabel, explanation: rationalExplanation },
  {
    slug: 'dyadic', name: 'Dyadic rationals',
    label: dyadicRationalLabel, explanation: dyadicRationalExplanation,
  },
  {
    slug: 'continued-fractions', name: 'Continued fractions',
    label: continuedFractionShorthandLabel, explanation: continuedFractionShorthandExplanation,
  },
  {
    slug: 'nested-continued-fractions', name: 'Nested continued fractions',
    label: continuedFractionLabel, explanation: continuedFractionExplanation,
  },
  {
    slug: 'christoffel', name: 'Christoffel words',
    label: christoffelWordLabel, explanation: christoffelWordExplanation,
  },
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

// What the URL falls back to. `left` is which side a new move multiplies on: false is
// Stern-Brocot, true is Calkin-Wilf. A preset is a URL: Stern-Brocot is
// ?view=rationals&dir=down&depth=3&path=&explain=false&left=false
const DEFAULTS = {
  view: 'paths', direction: 'both', depth: 3, center: '', explain: false, left: false,
};

// ---------- state ----------

// The persistent settings, which are the ones the URL carries. Everything below the next
// block is derived from them, or is transient (held keys).
let state = parseState(location.search, {
  views: VIEWS.map(({ slug }) => slug),
  maxDepth: MAX_DEPTH,
  defaults: DEFAULTS,
});

let boxIds = ids(state.depth);                            // which boxes there are
const resolveAll = (center, left) =>
  new Map(boxIds.map((id) => [id, resolve(id, center, left)]));

// Explanations don't depend on where the center is, so they are resolved once against the
// identity and never change when you move. They change with the depth and the side.
let explainNodes = resolveAll('', state.left);

let nodes = resolveAll(state.center, state.left); // what each box shows, for the current center
let boxes = [];                                   // where each box goes: { id, x, y, w, h }

const trailOf = () => trail(state.center, state.left, state.depth);
let trailIds = trailOf();   // the boxes on the way back to the identity, center first
let space = { width: 0, height: 0 };   // the SVG's size, set when the boxes are laid out

// Transient: only while a key is down. A held key overrides the setting underneath it.
const held = [];                                  // held directions, most recent last
let spaceHeld = false;

const direction = () => held[held.length - 1] ?? state.direction;
const explaining = () => state.explain || spaceHeld;

// ---------- scene ----------

const svg = document.getElementById('tree');
const viewMenu = document.getElementById('view');
const directionMenu = document.getElementById('direction');
const depthMenu = document.getElementById('depth');
const explainButton = document.getElementById('explain');
const leftButton = document.getElementById('left');
const resetButton = document.getElementById('reset');

viewMenu.replaceChildren(...VIEWS.map(({ slug, name }) => new Option(name, slug)));
directionMenu.replaceChildren(...DIRECTIONS.map(({ value, name }) => new Option(name, value)));
depthMenu.replaceChildren(
  ...Array.from({ length: MAX_DEPTH }, (_, i) => new Option(`Depth ${i + 1}`, i + 1)),
);

function svgEl(tag, attrs = {}) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [name, val] of Object.entries(attrs)) el.setAttribute(name, val);
  return el;
}

const trailLayer = svgEl('g', { class: 'trail', 'pointer-events': 'none' });
const boxLayer = svgEl('g');
const labelLayer = svgEl('g', { 'pointer-events': 'none' }); // taps fall through to the boxes
svg.append(trailLayer, boxLayer, labelLayer);

// ---------- labels ----------

// A foreignObject the size of the box, holding one label. One function serves every view.
function mathLabel(box, markup) {
  const slot = svgEl('foreignObject', {
    x: box.x - box.w / 2, y: box.y - box.h / 2, width: box.w, height: box.h,
  });
  slot.innerHTML = `<div class="math">${markup}</div>`;
  return slot;
}

// Sets each label's font size so its <math> fills FILL of its box, whatever the label is.
// It needs the boxes to be in the document, so call it after appending. All the writes and
// then all the reads, so the browser lays the page out once and not once per box.
function fitLabels() {
  const slots = [...labelLayer.querySelectorAll('foreignObject')];
  const text = slots.map((slot) => slot.querySelector('.math'));
  text.forEach((el) => { el.style.fontSize = `${BASE_FONT_SIZE}px`; });
  const sizes = slots.map((slot) => [
    slot.getBoundingClientRect(),
    slot.querySelector('math').getBoundingClientRect(),
  ]);
  sizes.forEach(([room, content], i) => {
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

// One quadrilateral per link on the trail, drawn beneath the white boxes so only the parts
// outside them show. Where boxes meet corner to corner, that is a bow-tie at each corner.
function renderTrail() {
  trailLayer.replaceChildren(...trailIds.slice(1).map((id, i) => svgEl('polygon', {
    points: ribbon(trailIds[i], id, space).map((point) => point.join(',')).join(' '),
  })));
}

// Dims every box outside the active direction, along with its label. Both layers are built
// from `boxes` in the same order, so they line up by index.
function applyDim() {
  const active = direction();
  boxes.forEach(({ id }, i) => {
    const dim = !inDirection(id, active) && !trailIds.includes(id);
    boxLayer.children[i]?.classList.toggle('dim', dim);
    labelLayer.children[i]?.classList.toggle('dim', dim);
  });
}

function renderLabels() {
  const { label, explanation } = VIEWS.find(({ slug }) => slug === state.view);
  const [data, describe] = explaining() ? [explainNodes, explanation] : [nodes, label];
  labelLayer.replaceChildren(...boxes.map((box) => mathLabel(box, describe(data.get(box.id)))));
  fitLabels();
  applyDim();
}

// Lays the boxes out in the SVG's own pixels, so the space they divide is exactly the space
// on screen, and redoes it whenever the window changes size.
function render() {
  const { width, height } = svg.getBoundingClientRect();
  if (!width || !height) return;
  space = { width, height };
  boxes = boxIds.map((id) => ({ id, ...geometry(id, space) }));
  svg.setAttribute('viewBox', `${-width / 2} ${-height / 2} ${width} ${height}`);
  renderBoxes();
  renderTrail();
  renderLabels();
}

// The controls show the effective state: a held key shows through, and releasing it falls
// back to the setting underneath. The view menu is never affected by a held key.
// `data-held` marks a control that is only showing a held key, drawn differently from a
// latched one.
function syncControls() {
  viewMenu.value = state.view;
  depthMenu.value = state.depth;
  directionMenu.value = direction();
  directionMenu.toggleAttribute('data-held', held.length > 0);
  explainButton.setAttribute('aria-pressed', explaining());
  explainButton.toggleAttribute('data-held', spaceHeld && !state.explain);
  leftButton.setAttribute('aria-pressed', state.left);
  resetButton.disabled = state.center === '';
}

// ---------- state changes ----------

let urlTimer;
function writeUrl() {
  clearTimeout(urlTimer);
  urlTimer = setTimeout(() => {
    try {
      history.replaceState(null, '', `${location.pathname}?${serializeState(state)}`);
    } catch {
      // the browser may refuse; the page works without it
    }
  }, URL_DELAY);
}

// The one way persistent settings change: it redraws only what the change affects, brings
// the controls up to date, and schedules the URL write.
function update(changes) {
  const before = state;
  state = { ...state, ...changes };
  const depthChanged = state.depth !== before.depth;
  const centerChanged = state.center !== before.center;
  const leftChanged = state.left !== before.left;

  if (depthChanged) boxIds = ids(state.depth);
  if (depthChanged || leftChanged) explainNodes = resolveAll('', state.left);
  if (depthChanged || centerChanged || leftChanged) nodes = resolveAll(state.center, state.left);
  if (depthChanged || centerChanged || leftChanged) trailIds = trailOf();
  
  if (depthChanged) {
    render();                                             // a new set of boxes
  } else if (
    centerChanged || leftChanged || state.view !== before.view || state.explain !== before.explain
  ) {
    if (centerChanged || leftChanged) renderTrail();
    renderLabels();                                       // the boxes don't depend on these
  }
  if (state.direction !== before.direction) applyDim();

  syncControls();
  writeUrl();
}

function setSpaceHeld(value) {
  if (spaceHeld === value) return; // key repeat while Space is held does nothing
  spaceHeld = value;
  renderLabels();
  syncControls();
}

function setHeld(name, down) {
  if (down === held.includes(name)) return;
  if (down) held.push(name);
  else held.splice(held.indexOf(name), 1);
  applyDim();
  syncControls();
}

// ---------- wiring ----------

viewMenu.addEventListener('change', () => {
  update({ view: viewMenu.value });
  viewMenu.blur(); // give the keyboard back to the tree
});
directionMenu.addEventListener('change', () => {
  update({ direction: directionMenu.value });
  directionMenu.blur();
});
depthMenu.addEventListener('change', () => {
  update({ depth: Number(depthMenu.value) });
  depthMenu.blur();
});
explainButton.addEventListener('click', () => {
  update({ explain: !state.explain });
  explainButton.blur();
});
leftButton.addEventListener('click', () => {
  update({ left: !state.left });
  leftButton.blur();
});
resetButton.addEventListener('click', () => {
  update({ center: '' });
  resetButton.blur();
});

// Tapping or clicking a box moves the center there. Boxes dimmed by the current direction
// are not available, and do nothing.
boxLayer.addEventListener('click', (event) => {
  const { id } = event.target.dataset;
  if (id === undefined || !(inDirection(id, direction()) || trailIds.includes(id))) return;
  update({ center: resolve(id, state.center, state.left).path });
});

new ResizeObserver(render).observe(svg); // also fires once at start
document.fonts.ready.then(fitLabels);    // the math font loads late; measure again once it has
syncControls();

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
    setHeld(hold, true);
    return;
  }

  const move = MOVES[direction()]?.[event.key]; // in Both there is no entry, so nothing moves
  if (!move) return;
  event.preventDefault();
  update({ center: extend(state.center, move) });
});

document.addEventListener('keyup', (event) => {
  if (event.code === 'Space') {
    event.preventDefault();
    setSpaceHeld(false);
    return;
  }
  const hold = HOLD_KEYS[event.key];
  if (hold) setHeld(hold, false);
});

window.addEventListener('blur', () => { // no keyup if the window loses focus
  held.length = 0;
  setSpaceHeld(false);
  applyDim();
  syncControls();
});
