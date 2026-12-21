// Reading and writing the page's settings in the URL query. Pure, so it is unit-testable.
// Only persistent settings are stored. Held keys never are: a shared link should reproduce
// what was set up, not a key that happened to be down.

import { extend } from './logic.js';

export const DIRECTIONS = ['both', 'down', 'up'];

// A path from the URL is untrusted: a long one makes matrix entries and Christoffel words
// huge. This is a safety cap, not a design limit.
export const MAX_PATH_LENGTH = 24;

// Keeps only the move letters, cancels inverse pairs, and cuts the result to the cap.
export function cleanPath(text) {
  let path = '';
  for (const key of text) {
    if ('LRlr'.includes(key)) path = extend(path, key);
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

// Settings from a query string. Anything missing or invalid falls back to the default,
// and depth is clamped to 1..maxDepth.
export function parseState(search, { views, maxDepth, defaults }) {
  const params = new URLSearchParams(search);
  const view = params.get('view');
  const direction = params.get('dir');
  const depth = Number.parseInt(params.get('depth'), 10);
  return {
    view: views.includes(view) ? view : defaults.view,
    direction: DIRECTIONS.includes(direction) ? direction : defaults.direction,
    depth: Number.isInteger(depth) ? Math.min(Math.max(depth, 1), maxDepth) : defaults.depth,
    center: params.has('path') ? cleanPath(params.get('path')) : defaults.center,
    explain: parseBoolean(params.get('explain'), defaults.explain),
    prepend: parseBoolean(params.get('prepend'), defaults.prepend),
  };
}

// Every setting is written, so a link keeps its meaning if a default changes later.
export function serializeState({ view, direction, depth, center, explain, prepend }) {
  return new URLSearchParams({
    view,
    dir: direction,
    depth: String(depth),
    path: center,
    explain: String(explain),
    prepend: String(prepend),
  }).toString();
}
