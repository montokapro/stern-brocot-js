// Reading and writing the page's settings in the URL query. Pure, so it is unit-testable.
// Only persistent settings are stored. Held keys never are: a shared link should reproduce
// what was set up, not a key that happened to be down.

import { extend, isGenerator, STANDARD } from './logic.js';

export const DIRECTIONS = ['both', 'down', 'up'];

// A path from the URL is untrusted: a long one makes matrix entries and Christoffel words
// huge. This is a safety cap, not a design limit.
export const MAX_PATH_LENGTH = 24;

// Keeps only the move letters, cancels inverse pairs, and cuts the result to the cap.
// The path is in product order, and cancelling neighbours is the same from either end.
export function cleanPath(text) {
  let path = '';
  for (const key of text) {
    if ('LRlr'.includes(key)) path = extend(path, key, false);
    if (path.length >= MAX_PATH_LENGTH) break;
  }
  return path;
}

// A boolean is written as the text true or false. Anything else is not a boolean.
function parseBoolean(text, fallback) {
  if (text === 'true') return true;
  if (text === 'false') return false;
  return fallback;
}

// A generator is written as four comma-separated integers, row by row: 1,0,1,1 is [1 0; 1 1].
// Returns the matrix, or null if the text is missing, malformed, or not a valid generator.
const MATRIX_TEXT = /^-?\d+(,-?\d+){3}$/;
function parseMatrix(text) {
  if (!MATRIX_TEXT.test(text ?? '')) return null;
  const matrix = text.split(',').map((entry) => Number(entry) + 0); // + 0 turns -0 into 0
  return isGenerator(matrix) ? matrix : null;
}

// Settings from a query string. Anything missing or invalid falls back to the default,
// and depth is clamped to 1..maxDepth. L and R are read as a pair: if either is missing or
// invalid, both fall back, because half a pair would silently change what every path means.
export function parseState(search, { views, maxDepth, defaults }) {
  const params = new URLSearchParams(search);
  const view = params.get('view');
  const direction = params.get('dir');
  const depth = Number.parseInt(params.get('depth'), 10);
  const L = parseMatrix(params.get('L'));
  const R = parseMatrix(params.get('R'));
  return {
    view: views.includes(view) ? view : defaults.view,
    direction: DIRECTIONS.includes(direction) ? direction : defaults.direction,
    depth: Number.isInteger(depth) ? Math.min(Math.max(depth, 1), maxDepth) : defaults.depth,
    center: params.has('path') ? cleanPath(params.get('path')) : defaults.center,
    explain: parseBoolean(params.get('explain'), defaults.explain),
    prepend: parseBoolean(params.get('prepend'), defaults.prepend),
    L: L && R ? L : defaults.L,
    R: L && R ? R : defaults.R,
  };
}

// Every setting is written, so a link keeps its meaning if a default changes later. The one
// exception is the generators: the standard pair is the mathematics and not a tunable default,
// so it is left out, and existing links keep working. A custom pair must be written, because a
// path means something else without it.
export function serializeState({ view, direction, depth, center, explain, prepend, L, R }) {
  const params = new URLSearchParams({
    view,
    dir: direction,
    depth: String(depth),
    path: center,
    explain: String(explain),
    prepend: String(prepend),
  });
  if (L.join() !== STANDARD.L.join() || R.join() !== STANDARD.R.join()) {
    params.set('L', L.join(','));
    params.set('R', R.join(','));
  }
  return params.toString().replaceAll('%2C', ','); // commas are legal in a query
}
