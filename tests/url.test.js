import { describe, it, expect } from 'vitest';
import { cleanPath, parseState, serializeState, MAX_PATH_LENGTH } from '../src/url.js';

const config = {
  views: ['paths', 'matrices'],
  maxDepth: 6,
  defaults: {
    view: 'paths', direction: 'both', depth: 3, center: '', explain: false, prepend: false, L: [1, 0, 1, 1], R: [1, 1, 0, 1]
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

describe('generators in the URL', () => {
  it('uses the standard pair when absent', () => {
    expect(parseState('', config)).toMatchObject({ L: [1, 0, 1, 1], R: [1, 1, 0, 1] });
  });

  it('reads L and R', () => {
    expect(parseState('?L=0,1,1,0&R=1,1,0,1', config))
      .toMatchObject({ L: [0, 1, 1, 0], R: [1, 1, 0, 1] });
  });

  it('falls back to both defaults if either is invalid', () => {
    for (const query of ['?L=0,1,1,0', '?L=0,1,1,0&R=2,0,0,1', '?L=1,0,1&R=1,1,0,1',
      '?L=a,b,c,d&R=1,1,0,1', '?L=1,,1,1&R=1,1,0,1', '?L=1,0,1,1&R=9,8,1,1']) {
      expect(parseState(query, config)).toMatchObject({ L: [1, 0, 1, 1], R: [1, 1, 0, 1] });
    }
  });

  it('leaves the standard pair out of the URL', () => {
    expect(serializeState(config.defaults)).not.toMatch(/[LR]=/);
  });

  it('writes a custom pair with literal commas, and round-trips it', () => {
    const state = { ...config.defaults, L: [0, 1, 1, 0], R: [1, 1, 0, 1] };
    const query = serializeState(state);
    expect(query).toContain('L=0,1,1,0&R=1,1,0,1');
    expect(parseState(query, config)).toEqual(state);
  });

  it('keeps a custom R alone from counting as a custom pair when L is standard', () => {
    const state = { ...config.defaults, R: [1, 2, 0, 1] };
    expect(serializeState(state)).toContain('R=1,2,0,1');
  });
});
