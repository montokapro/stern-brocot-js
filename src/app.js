// Rendering and interaction. The math and geometry come from logic.js and labels.js, and the
// URL handling from url.js; this file wires them to the page.

import {
  extend, geometry, geometryDuring, ids, inDirection, inverseKey, resolve, ribbon,
  ribbonBetween, stepId, stepIds, trail, makeGenerators, STANDARD
} from './logic.js';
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
const STEP_MS = 300;        // how long one step of the center takes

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
// hide. In Both nothing hides and the arrows do nothing.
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

// What the URL falls back to. `left` is which end of the path a new move joins: false is the
// back (Stern-Brocot), true is the front (Calkin-Wilf). A preset is a URL: Stern-Brocot is
// ?view=rationals&dir=down&depth=3&path=&explain=false&left=false
const DEFAULTS = {
  view: 'paths', direction: 'both', depth: 3, center: '', explain: false, prepend: false,
  L: STANDARD.L, R: STANDARD.R,
};

// ---------- state ----------

// The persistent settings, which are the ones the URL carries. Everything below the next
// block is derived from them, or is transient (held keys, an animation in progress).
let state = parseState(location.search, {
  views: VIEWS.map(({ slug }) => slug),
  maxDepth: MAX_DEPTH,
  defaults: DEFAULTS,
});

// The generators, from the URL. Nothing on the page changes them yet, so they are fixed for
// the session: a different pair is a different page load. When something does change them,
// they become state like the rest, and `update` rebuilds `nodes` and `explainNodes`.
const generators = makeGenerators(state.L, state.R);

let boxIds = ids(state.depth);                            // which boxes there are
const resolveAll = (center, prepend) =>
      new Map(boxIds.map((id) => [id, resolve(id, center, prepend, generators)]));

// Explanations don't depend on where the center is, so they are resolved once against the
// identity and never change when you move. They change with the depth and the side.
let explainNodes = resolveAll('', state.prepend);

let nodes = resolveAll(state.center, state.prepend);         // what each box shows
let trailIds = trail(state.center, state.prepend, state.depth); // the way back, center first
let space = { width: 0, height: 0 };  // the SVG's size in pixels, which the boxes divide
let boxes = [];                       // where each box goes: { id, x, y, w, h }
let animating = false;                // true while the center is stepping

// Transient: only while a key is down. A held key overrides the setting underneath it.
const held = [];                      // held directions, most recent last
let spaceHeld = false;

const direction = () => held[held.length - 1] ?? state.direction;
const explaining = () => state.explain || spaceHeld;
const currentView = () => VIEWS.find(({ slug }) => slug === state.view);

// ---------- scene ----------

const svg = document.getElementById('tree');
const viewMenu = document.getElementById('view');
const directionMenu = document.getElementById('direction');
const depthMenu = document.getElementById('depth');
const explainButton = document.getElementById('explain');
const prependButton = document.getElementById('prepend');
const appendButton = document.getElementById('append');
const resetButton = document.getElementById('reset');

viewMenu.replaceChildren(...VIEWS.map(({ slug, name }) => new Option(name, slug)));
directionMenu.replaceChildren(...DIRECTIONS.map(({ value, name }) => new Option(name, value)));
depthMenu.replaceChildren(
  ...Array.from({ length: MAX_DEPTH }, (_, i) => new Option(`Depth ${i + 1}`, i + 1)),
);

function svgEl(tag, attrs) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [name, val] of Object.entries(attrs)) el.setAttribute(name, val);
  return el;
}

// The trail goes beneath the boxes, which are filled, so only the parts outside them show.
const trailLayer = svgEl('g', { class: 'trail', 'pointer-events': 'none' });
const boxLayer = svgEl('g', {});
svg.append(trailLayer, boxLayer);

// ---------- boxes ----------

// One box: a rect and its label, drawn at size w × h centered on the group's origin, so
// placing it and resizing it is only a transform on the group. `id` is the box's id once it
// is at rest, which is what a click on it means.
function buildBox(id, markup, w, h) {
  const rect = svgEl('rect', {
    class: 'box', 'data-id': id,
    x: -w / 2, y: -h / 2, width: w, height: h, rx: Math.min(w, h) * CORNER,
  });
  const slot = svgEl('foreignObject', {
    x: -w / 2, y: -h / 2, width: w, height: h, 'pointer-events': 'none',
  });
  slot.innerHTML = `<div class="math">${markup}</div>`;
  return svgEl('g', {}).appendChild(rect).parentNode.appendChild(slot).parentNode;
}

// Sets each label's font size so its <math> fills FILL of its box, whatever the label is.
// It needs the boxes to be in the document, so call it after appending. All the writes and
// then all the reads, so the browser lays the page out once and not once per box.
function fitLabels() {
  const slots = [...boxLayer.querySelectorAll('foreignObject')];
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

// ---------- drawing a frame at rest ----------

// A box outside the active direction hides, unless it is on the trail back to the identity.
const hidden = (id, active, onTrail) => !inDirection(id, active) && !onTrail.includes(id);

// Positions the boxes and hides those outside the active direction. Group i is box i,
// because both are built from `boxes`.
function placeBoxes() {
  const active = direction();
  boxes.forEach(({ id, x, y }, i) => {
    const group = boxLayer.children[i];
    if (!group) return;
    const hide = hidden(id, active, trailIds);
    group.setAttribute('transform', `translate(${x} ${y})`);
    group.setAttribute('opacity', hide ? 0 : 1);
    group.classList.toggle('hidden', hide);
  });
}

function renderBoxes() {
  const { label, explanation } = currentView();
  const [data, describe] = explaining() ? [explainNodes, explanation] : [nodes, label];
  boxLayer.replaceChildren(
    ...boxes.map(({ id, w, h }) => buildBox(id, describe(data.get(id)), w, h)),
  );
  fitLabels();
  placeBoxes();
}

const pointsOf = (quad) => quad.map((point) => point.join(',')).join(' ');

// One quadrilateral per link on the trail, drawn beneath the boxes so only the parts outside
// them show. Where boxes meet corner to corner, that is a bow-tie at each corner.
function renderTrail() {
  trailLayer.replaceChildren(...trailIds.slice(1).map((id, i) => svgEl('polygon', {
    points: pointsOf(ribbon(trailIds[i], id, space)),
  })));
}

// Redraws the frame at rest, unless a step is animating: the animation is drawing the boxes,
// and when it ends it draws everything from the current state.
function redraw() {
  if (animating) return;
  renderBoxes();
  renderTrail();
}

// Lays the boxes out in the SVG's own pixels, so the space they divide is exactly the space
// on screen, and redoes it whenever the window changes size.
function render() {
  const { width, height } = svg.getBoundingClientRect();
  if (!width || !height) return;
  space = { width, height };
  boxes = boxIds.map((id) => ({ id, ...geometry(id, space) }));
  svg.setAttribute('viewBox', `${-width / 2} ${-height / 2} ${width} ${height}`);
  redraw();
}

function applyVisibility() {
  if (!animating) placeBoxes();
}

// ---------- the animation ----------

const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const smoothstep = (t) => t * t * (3 - 2 * t);

// Animates the center stepping to its neighbor `move`, and resolves when it ends. It builds
// every box that is visible before the step, after it, or both, at the size it ends at, and
// then only changes each one's transform and opacity.
function animateStep(move) {
  if (reducedMotion()) return Promise.resolve();

  const { depth, prepend } = state;
  const centerAfter = extend(state.center, move, prepend);
  const nodesAfter = resolveAll(centerAfter, prepend);
  const trailAfter = trail(centerAfter, prepend, depth);
  const active = direction();
  const { label, explanation } = currentView();
  const [dataBefore, dataAfter, describe] = explaining()
    ? [explainNodes, explainNodes, explanation]
    : [nodes, nodesAfter, label];
  const opacityOf = (id, onTrail) => (hidden(id, active, onTrail) ? 0 : 1);

  // Each box by its id before the step. One that is only past the old edge fades in; one that
  // ends up past the new edge fades out.
  const entries = stepIds(depth, move).map((oldId) => {
    const newId = stepId(oldId, move);
    const wasThere = oldId.length <= depth;
    const willBeThere = newId.length <= depth;
    const { w, h } = geometry(newId, space);
    const markup = describe(wasThere ? dataBefore.get(oldId) : dataAfter.get(newId));
    return {
      oldId,
      w,
      group: buildBox(newId, markup, w, h),
      from: wasThere ? opacityOf(oldId, trailIds) : 0,
      to: willBeThere ? opacityOf(newId, trailAfter) : 0,
    };
  });

  // The links of the trail before and after, by their boxes' ids before the step. Each link
  // is two boxes, one id a letter longer than the other. A link in both stays; one only in the
  // old trail fades out, and one only in the new trail fades in.
  const backToOld = (id) => stepId(id, inverseKey(move));
  const pairsOf = (list, toOld) => list.slice(1).map((id, i) => [toOld(list[i]), toOld(id)]);
  const keyOf = ([a, b]) => (a < b ? `${a}|${b}` : `${b}|${a}`);
  const oldLinks = new Map(pairsOf(trailIds, (id) => id).map((pair) => [keyOf(pair), pair]));
  const newLinks = new Map(pairsOf(trailAfter, backToOld).map((pair) => [keyOf(pair), pair]));
  const links = [...new Set([...oldLinks.keys(), ...newLinks.keys()])].map((key) => ({
    pair: oldLinks.get(key) ?? newLinks.get(key),
    from: oldLinks.has(key) ? 1 : 0,
    to: newLinks.has(key) ? 1 : 0,
    polygon: svgEl('polygon', {}),
  }));

  trailLayer.replaceChildren(...links.map((link) => link.polygon));
  boxLayer.replaceChildren(...entries.map((entry) => entry.group));
  fitLabels();

  // t runs from 0 to 1 through the step.
  const frame = (t) => {
    const at = (id) => geometryDuring(id, move, t, space);
    for (const entry of entries) {
      const g = at(entry.oldId);
      entry.group.setAttribute('transform', `translate(${g.x} ${g.y}) scale(${g.w / entry.w})`);
      entry.group.setAttribute('opacity', entry.from + (entry.to - entry.from) * t);
    }
    for (const link of links) {
      const [a, b] = link.pair;
      const [parent, child] = b.length > a.length ? [a, b] : [b, a];
      link.polygon.setAttribute(
        'points',
        pointsOf(ribbonBetween(at(parent), at(child), child.slice(-1))),
      );
      link.polygon.setAttribute('opacity', link.from + (link.to - link.from) * t);
    }
  };

  frame(0);
  return new Promise((done) => {
    const start = performance.now();
    const tick = (now) => {
      const progress = Math.min(1, Math.max(0, (now - start) / STEP_MS));
      frame(smoothstep(progress));
      if (progress < 1) requestAnimationFrame(tick);
      else done();
    };
    requestAnimationFrame(tick);
  });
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
  prependButton.setAttribute('aria-pressed', state.prepend);
  appendButton.setAttribute('aria-pressed', !state.prepend);
  resetButton.disabled = state.center === '' || animating;
}

// The one way persistent settings change: it redraws only what the change affects, brings
// the controls up to date, and schedules the URL write. While a step is animating it only
// changes the state: the animation ends by drawing everything from it.
function update(changes) {
  const before = state;
  state = { ...state, ...changes };
  const depthChanged = state.depth !== before.depth;
  const centerChanged = state.center !== before.center;
  const prependChanged = state.prepend !== before.prepend;

  if (depthChanged) boxIds = ids(state.depth);
  if (depthChanged || prependChanged) explainNodes = resolveAll('', state.prepend);
  if (depthChanged || centerChanged || prependChanged) {
    nodes = resolveAll(state.center, state.prepend);
    trailIds = trail(state.center, state.prepend, state.depth);
  }

  if (!animating) {
    if (depthChanged) {
      render();                                           // a new set of boxes
    } else if (
      centerChanged || prependChanged || state.view !== before.view || state.explain !== before.explain
    ) {
      redraw();                                           // the boxes don't depend on these
    }
    if (state.direction !== before.direction) applyVisibility();
  }

  syncControls();
  writeUrl();
}

// Records that the center has stepped to its neighbor `move`, without drawing anything.
function commitStep(move) {
  state = { ...state, center: extend(state.center, move, state.prepend) };
  nodes = resolveAll(state.center, state.prepend);
  trailIds = trail(state.center, state.prepend, state.depth);
  writeUrl();
}

// Moves the center along `moves`, one step at a time, each one animated. Input that would
// move it is ignored until this finishes, so a held key steps once per animation.
async function walk(moves) {
  if (animating || moves === '') return;
  animating = true;
  syncControls();
  try {
    for (const move of moves) {
      await animateStep(move);
      commitStep(move);
    }
  } finally {
    animating = false;
    render();
    syncControls();
  }
}

function setSpaceHeld(value) {
  if (spaceHeld === value) return; // key repeat while Space is held does nothing
  spaceHeld = value;
  redraw();
  syncControls();
}

function setHeld(name, down) {
  if (down === held.includes(name)) return;
  if (down) held.push(name);
  else held.splice(held.indexOf(name), 1);
  applyVisibility();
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
prependButton.addEventListener('click', () => {
  update({ prepend: true });
  prependButton.blur();
});
appendButton.addEventListener('click', () => {
  update({ prepend: false });
  appendButton.blur();
});
resetButton.addEventListener('click', () => {
  update({ center: '' }); // a jump, not a walk: a long path would take many steps
  resetButton.blur();
});

// Tapping or clicking a box walks the center to it. Boxes hidden by the current direction are
// not available, except those on the trail back to the identity, which is how you backtrack.
boxLayer.addEventListener('click', (event) => {
  const { id } = event.target.dataset;
  if (id === undefined || animating) return;
  if (hidden(id, direction(), trailIds)) return;
  walk(id);
});

new ResizeObserver(render).observe(svg); // also fires once at start
document.fonts.ready.then(() => { if (!animating) fitLabels(); }); // the math font loads late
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
  walk(move);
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
  applyVisibility();
  syncControls();
});
