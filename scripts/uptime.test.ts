import { describe, expect, it } from 'vitest';
import { healthCheck, nextStep, pageCheck, targets } from './uptime';

describe('the uptime check', () => {
  it('takes the site for up only when it is the site', () => {
    expect(pageCheck(200, '<body><div id="root"></div></body>')).toBeUndefined();
    expect(pageCheck(200, '<h1>Site not found</h1>')).toBeDefined();
    expect(pageCheck(404, '<div id="root">')).toBe('answered 404');
  });

  it('takes the server for up only when it says so', () => {
    expect(healthCheck(200, '{"ok":true,"service":"douze-api"}')).toBeUndefined();
    expect(healthCheck(200, 'a page')).toBeDefined();
    expect(healthCheck(500, '{"ok":true}')).toBe('answered 500');
  });

  it('asks the server at its own origin, and nobody at an address that is not one', () => {
    const urls = (api: unknown) => targets('https://me.github.io/site', api).map((t) => t.url);
    expect(urls('https://x.dev/')).toEqual(['https://me.github.io/site/', 'https://x.dev/health']);
    for (const none of [undefined, '', 'nonsense', 'http://x.dev'])
      expect(urls(none)).toEqual(['https://me.github.io/site/']);
  });

  it('opens one issue for an outage and closes it once over', () => {
    expect(nextStep(true, false)).toBe('open');
    expect(nextStep(true, true)).toBe('none');
    expect(nextStep(false, true)).toBe('close');
    expect(nextStep(false, false)).toBe('none');
  });
});
