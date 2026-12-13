import { describe, it, expect } from 'vitest';
import { cleanPath, parseState, serializeState, MAX_PATH_LENGTH } from '../src/url.js';

const config = {
  views: ['paths', 'matrices'],
  maxDepth: 5,
  defaults: { view: 'paths', direction: 'both', depth: 3, center: '', explain: false },
};

describe('cleanPath', () => {
  it('drops unknown letters', () => expect(cleanPath('LxR!')).toBe('LR'));
  it('cancels inverse pairs', () => expect(cleanPath('RrL')).toBe('L'));
  it('cuts to the cap', () => expect(cleanPath('LR'.repeat(50))).toHaveLength(MAX_PATH_LENGTH));
});

describe('parseState', () => {
  it('gives the defaults for an empty query', () => {
    expect(parseState('', config)).toEqual(config.defaults);
  });

  it('reads every setting', () => {
    expect(parseState('?view=matrices&dir=down&depth=4&path=RL&explain=1', config)).toEqual({
      view: 'matrices', direction: 'down', depth: 4, center: 'RL', explain: true,
    });
  });

  it('falls back for unknown or malformed values', () => {
    const state = parseState('?view=nope&dir=sideways&depth=abc&explain=maybe', config);
    expect(state).toEqual({ ...config.defaults, explain: false });
  });

  it('clamps depth', () => {
    expect(parseState('?depth=99', config).depth).toBe(5);
    expect(parseState('?depth=0', config).depth).toBe(1);
  });

  it('allows an empty path, meaning the identity', () => {
    expect(parseState('?path=', { ...config, defaults: { ...config.defaults, center: 'R' } }).center)
      .toBe('');
  });
});

describe('serializeState', () => {
  it('round-trips', () => {
    const state = { view: 'matrices', direction: 'up', depth: 2, center: 'lRL', explain: true };
    expect(parseState(serializeState(state), config)).toEqual(state);
  });

  it('writes every setting', () => {
    expect(serializeState(config.defaults)).toBe('view=paths&dir=both&depth=3&path=&explain=0');
  });
});
