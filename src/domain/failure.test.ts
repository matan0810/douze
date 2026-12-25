import { describe, expect, it } from 'vitest';
import { parseDeviceError } from '../../shared/deviceErrors';
import { describeFailure } from './failure';

const site = 'https://matan0810.github.io/douze/';
const at = (hash: string) => ({ hash, site, version: '1.2.3' });

function failing(stack: string, error: Error = new TypeError('עדי wrote this')) {
  error.stack = stack;
  return error;
}
const chrome = `TypeError: עדי wrote this
    at Array.map (<anonymous>)
    at Xe (${site}assets/index-DrTS04s3.js:12:3456)
    at Ye (${site}assets/index-DrTS04s3.js:1:9)`;
const safari = `map@[native code]\nXe@${site}assets/index-DrTS04s3.js:12:3456\n@${site}assets/index-DrTS04s3.js:1:9`;

describe('what is told of a failure', () => {
  it('is the version, the screen, the kind and the place, as each browser writes it', () => {
    for (const stack of [chrome, safari]) {
      const told = describeFailure(failing(stack), at('#/2026/reveal'));
      expect(told).toEqual({
        version: '1.2.3',
        screen: 'reveal',
        kind: 'TypeError',
        place: '12:3456',
      });
      expect(parseDeviceError(told)).toEqual(told);
    }
  });

  it('names a screen and never whose it is', () => {
    const id = 'A'.repeat(22);
    expect(describeFailure(failing(chrome), at(`#/group/${id}`))?.screen).toBe('group');
    expect(describeFailure(failing(chrome), at('#/nonsense'))?.screen).toBe('home');
  });

  it('tells a kind it does not know as a plain error', () => {
    const odd = failing(chrome, Object.assign(new Error('x'), { name: 'עדי' }));
    expect(describeFailure(odd, at(''))?.kind).toBe('Error');
  });

  it('is silent about what is not the site: extensions, other sites, things that are no error', () => {
    const others = [
      failing('TypeError: x\n    at a (chrome-extension://abc/assets/index.js:1:2)'),
      failing('TypeError: x\n    at a (https://matan0810.github.io/other/assets/index.js:1:2)'),
      failing(''),
      'text',
      null,
    ];
    for (const other of others) expect(describeFailure(other, at(''))).toBeUndefined();
  });
});
