import { isId, isSecret } from '../../shared/ids';
import { isStage, type Stage } from '../../shared/years';
import { isYear } from './game';

export const FINAL_VIEWS = [
  'table',
  'stats',
  'semi-1',
  'semi-2',
  'season',
  'reveal',
  'plan',
] as const;
export type FinalView = (typeof FINAL_VIEWS)[number];

/** The view of a year's semi, by its index. */
export function semiView(index: number): FinalView {
  return index === 0 ? 'semi-1' : 'semi-2';
}

/** The index of the semi a view shows, or undefined. */
export function semiIndex(view: FinalView): number | undefined {
  return view === 'semi-1' ? 0 : view === 'semi-2' ? 1 : undefined;
}

/** How a sign-in that did not finish ends, in place of a code. */
export const SIGN_IN_ENDS = ['failed', 'expired', 'unavailable', 'paused'];

export type Route =
  | { name: 'home' }
  | { name: 'final'; year: number; view: FinalView }
  | { name: 'player'; year: number; id: string }
  | { name: 'history' }
  | { name: 'groups' }
  /** One's own prediction, in the newest year of the group on show. */
  | { name: 'mine' }
  | { name: 'group'; id: string }
  /** A group's year, on one of its stages. */
  | { name: 'groupYear'; id: string; year: number; stage: Stage }
  /** Where the site's admin prepares and publishes the official years, for every group. */
  | { name: 'admin' }
  | { name: 'adminYear'; year: number }
  /** Where the admin sets up a rehearsal of the evening (`rehearsal.ts`). */
  | { name: 'rehearsal' }
  /** An invitation: the secret rides in the hash, which never reaches a server's log. */
  | { name: 'join'; id: string; secret: string }
  /** Back from Google: the one-time code to collect a session with, or `failed`. */
  | { name: 'signedIn'; code: string }
  /** The account's own settings: signing out and deleting it. */
  | { name: 'settings' }
  /** How to play, and what the site is: open to everyone, signed in or not. */
  | { name: 'guide'; at?: 'scoring' }
  | { name: 'about' };

const isView = (v: unknown): v is FinalView => FINAL_VIEWS.some((view) => view === v);

/**
 * Every screen has its own address in the hash, so it can be shared and survives a reload
 * (DESIGN.md, section 5). Unknown addresses fall back to home.
 */
export function parseRoute(hash: string): Route {
  const [first, second, third, fourth] = hash.replace(/^#\/?/, '').split(/[/?]/);
  if (first === 'history') return { name: 'history' };
  if (first === 'mine') return { name: 'mine' };
  if (first === 'groups') return { name: 'groups' };
  if (first === 'admin' && second === 'rehearsal') return { name: 'rehearsal' };
  if (first === 'admin') {
    const year = /^\d{4}$/.test(second ?? '') ? Number(second) : NaN;
    return isYear(year) ? { name: 'adminYear', year } : { name: 'admin' };
  }
  if (first === 'group' && isId(second)) {
    const year = /^\d{4}$/.test(third ?? '') ? Number(third) : NaN;
    if (!isYear(year)) return { name: 'group', id: second };
    return { name: 'groupYear', id: second, year, stage: isStage(fourth) ? fourth : 'final' };
  }
  if (first === 'join' && isId(second) && isSecret(third))
    return { name: 'join', id: second, secret: third };
  if (first === 'settings') return { name: 'settings' };
  if (first === 'how-to-play')
    return second === 'scoring' ? { name: 'guide', at: 'scoring' } : { name: 'guide' };
  if (first === 'about') return { name: 'about' };
  if (first === 'signed-in' && second && (SIGN_IN_ENDS.includes(second) || isSecret(second)))
    return { name: 'signedIn', code: second };
  const year = /^\d{4}$/.test(first ?? '') ? Number(first) : NaN;
  if (!isYear(year)) return { name: 'home' };
  if (second === 'player' && third && /^[\w-]{1,60}$/.test(third))
    return { name: 'player', year, id: third };
  return { name: 'final', year, view: isView(second) ? second : 'table' };
}

/** The group a pasted link leads to, or whose bare id it is. */
export function groupInLink(text: string): string | undefined {
  const pasted = text.trim();
  const [bare] = [pasted].filter(isId);
  if (bare) return bare;
  const at = pasted.indexOf('#');
  const route = at < 0 ? undefined : parseRoute(pasted.slice(at));
  return route?.name === 'group' || route?.name === 'groupYear' ? route.id : undefined;
}

export function routeHash(route: Route): string {
  switch (route.name) {
    case 'home':
      return '#/';
    case 'history':
      return '#/history';
    case 'final':
      return route.view === 'table' ? `#/${route.year}` : `#/${route.year}/${route.view}`;
    case 'player':
      return `#/${route.year}/player/${route.id}`;
    case 'mine':
      return '#/mine';
    case 'groups':
      return '#/groups';
    case 'group':
      return `#/group/${route.id}`;
    case 'groupYear':
      return `#/group/${route.id}/${route.year}${route.stage === 'final' ? '' : `/${route.stage}`}`;
    case 'admin':
      return '#/admin';
    case 'adminYear':
      return `#/admin/${route.year}`;
    case 'rehearsal':
      return '#/admin/rehearsal';
    case 'join':
      return `#/join/${route.id}/${route.secret}`;
    case 'signedIn':
      return `#/signed-in/${route.code}`;
    case 'settings':
      return '#/settings';
    case 'guide':
      return route.at ? `#/how-to-play/${route.at}` : '#/how-to-play';
    case 'about':
      return '#/about';
  }
}
