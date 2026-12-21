import { describe, it, expect } from 'vitest';
import { cleanPath, parseState, serializeState, MAX_PATH_LENGTH } from '../src/url.js';

const config = {
  views: ['paths', 'matrices'],
  maxDepth: 6,
  defaults: {
    view: 'paths', direction: 'both', depth: 3, center: '', explain: false, prepend: false,
  },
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
    const query = '?view=matrices&dir=down&depth=4&path=RL&explain=true&prepend=true';
    expect(parseState(query, config)).toEqual({
      view: 'matrices', direction: 'down', depth: 4, center: 'RL', explain: true, prepend: true,
    });
  });

  it('reads false as false, even when the default is true', () => {
    const defaults = { ...config.defaults, explain: true, prepend: true };
    expect(parseState('?explain=false&prepend=false', { ...config, defaults }))
      .toMatchObject({ explain: false, prepend: false });
  });

  it('falls back for unknown or malformed values', () => {
    const query = '?view=nope&dir=sideways&depth=abc&explain=maybe&prepend=1';
    expect(parseState(query, config)).toEqual(config.defaults);
  });

  it('clamps depth', () => {
    expect(parseState('?depth=99', config).depth).toBe(6);
    expect(parseState('?depth=0', config).depth).toBe(1);
  });

  it('allows an empty path, meaning the identity', () => {
    const defaults = { ...config.defaults, center: 'R' };
    expect(parseState('?path=', { ...config, defaults }).center).toBe('');
  });
});

describe('serializeState', () => {
  it('round-trips', () => {
    const state = {
      view: 'matrices', direction: 'up', depth: 2, center: 'lRL', explain: true, prepend: true,
    };
    expect(parseState(serializeState(state), config)).toEqual(state);
  });

  it('writes every setting, booleans as true or false', () => {
    expect(serializeState(config.defaults))
      .toBe('view=paths&dir=both&depth=3&path=&explain=false&prepend=false');
  });
});

