import { isId, isSecret } from '../../shared/ids';
import { isStage, type Stage } from '../../shared/years';
import { isYear } from './game';

export const FINAL_VIEWS = [
  'table',
  'players',
  'stats',
  'semi-1',
  'semi-2',
  'season',
  'settings',
  'reveal',
  'plan',
] as const;
export type FinalView = (typeof FINAL_VIEWS)[number];

/** The views that work on this device's own finals; the rest show the group's. */
export const DEVICE_VIEWS: readonly FinalView[] = ['players', 'settings', 'plan'];

/** The view of a year's semi, by its index. */
export function semiView(index: number): FinalView {
  return index === 0 ? 'semi-1' : 'semi-2';
}

/** The index of the semi a view shows, or undefined. */
export function semiIndex(view: FinalView): number | undefined {
  return view === 'semi-1' ? 0 : view === 'semi-2' ? 1 : undefined;
}

/** How a sign-in that did not finish ends, in place of a code. */
export const SIGN_IN_ENDS = ['failed', 'expired', 'unavailable'];

export type Route =
  | { name: 'home' }
  | { name: 'final'; year: number; view: FinalView }
  | { name: 'player'; year: number; id: string }
  | { name: 'history' }
  | { name: 'new' }
  | { name: 'groups' }
  /** One's own prediction, in the newest year of the group on show. */
  | { name: 'mine' }
  | { name: 'group'; id: string }
  /** A group's year, on one of its stages. */
  | { name: 'groupYear'; id: string; year: number; stage: Stage }
  /** An invitation: the secret rides in the hash, which never reaches a server's log. */
  | { name: 'join'; id: string; secret: string }
  /** Back from Google: the one-time code to collect a session with, or `failed`. */
  | { name: 'signedIn'; code: string }
  /** What is kept about a person, and how to delete it. */
  | { name: 'privacy' };

const isView = (v: unknown): v is FinalView => FINAL_VIEWS.some((view) => view === v);

/**
 * Every screen has its own address in the hash, so it can be shared and survives a reload
 * (DESIGN.md, section 5). Unknown addresses fall back to home.
 */
export function parseRoute(hash: string): Route {
  const [first, second, third, fourth] = hash.replace(/^#\/?/, '').split(/[/?]/);
  if (first === 'history') return { name: 'history' };
  if (first === 'new') return { name: 'new' };
  if (first === 'mine') return { name: 'mine' };
  if (first === 'groups') return { name: 'groups' };
  if (first === 'group' && isId(second)) {
    const year = /^\d{4}$/.test(third ?? '') ? Number(third) : NaN;
    if (!isYear(year)) return { name: 'group', id: second };
    return { name: 'groupYear', id: second, year, stage: isStage(fourth) ? fourth : 'final' };
  }
  if (first === 'join' && isId(second) && isSecret(third))
    return { name: 'join', id: second, secret: third };
  if (first === 'privacy') return { name: 'privacy' };
  if (first === 'signed-in' && second && (SIGN_IN_ENDS.includes(second) || isSecret(second)))
    return { name: 'signedIn', code: second };
  const year = /^\d{4}$/.test(first ?? '') ? Number(first) : NaN;
  if (!isYear(year)) return { name: 'home' };
  if (second === 'player' && third && /^[\w-]{1,60}$/.test(third))
    return { name: 'player', year, id: third };
  return { name: 'final', year, view: isView(second) ? second : 'table' };
}

export function routeHash(route: Route): string {
  switch (route.name) {
    case 'home':
      return '#/';
    case 'history':
      return '#/history';
    case 'new':
      return '#/new';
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
    case 'join':
      return `#/join/${route.id}/${route.secret}`;
    case 'signedIn':
      return `#/signed-in/${route.code}`;
    case 'privacy':
      return '#/privacy';
  }
}
