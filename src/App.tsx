import { useEffect } from 'react';
import type { GroupGames } from '../shared/groups';
import { DEVICE_VIEWS, routeHash, semiIndex, type FinalView, type Route } from './domain/routes';
import { useRoute } from './hooks/useRoute';
import { useI18n } from './i18n/context';
import { NavBar } from './layout/NavBar';
import { StarBackground } from './layout/StarBackground';
import { GroupYearScreen } from './screens/groupYear/GroupYearScreen';
import { GroupScreen } from './screens/groups/GroupScreen';
import { GroupsScreen } from './screens/groups/GroupsScreen';
import { PrivacyScreen } from './screens/privacy/PrivacyScreen';
import { SignedScreen } from './screens/groups/SignedScreen';
import { JoinScreen } from './screens/groups/JoinScreen';
import { HistoryScreen } from './screens/history/HistoryScreen';
import { GroupHome } from './screens/home/GroupHome';
import { HomeScreen } from './screens/home/HomeScreen';
import { MineScreen } from './screens/mine/MineScreen';
import { NewFinalScreen } from './screens/new/NewFinalScreen';
import { OpeningScreen } from './screens/opening/OpeningScreen';
import { PlayersScreen } from './screens/players/PlayersScreen';
import { GroupPlan } from './screens/plan/GroupPlan';
import { PlanScreen } from './screens/plan/PlanScreen';
import { RevealScreen } from './screens/reveal/RevealScreen';
import { SeasonScreen } from './screens/season/SeasonScreen';
import { SemiScreen } from './screens/semi/SemiScreen';
import { SettingsScreen } from './screens/settings/SettingsScreen';
import { ResultsScreen } from './screens/results/ResultsScreen';
import { StatsScreen } from './screens/stats/StatsScreen';
import { useAccount, type Account } from './state/account';
import { useGames } from './state/context';
import { resultYear, useShown, type Shown } from './state/shown';
import { Failed } from './ui/Failed';
import { Loading } from './ui/Loading';
import styles from './App.module.css';

function yearOf(route: Route): number | undefined {
  return 'year' in route ? route.year : undefined;
}

export function App() {
  const route = useRoute();
  const { t } = useI18n();
  const device = useGames();
  const shown = useShown();
  const account = useAccount();
  const { choose } = account;
  // The device's own finals on the screens that edit them, the group's on all the others.
  const editing = route.name === 'final' && DEVICE_VIEWS.includes(route.view);
  const { games } = editing ? device : shown;
  const latest = resultYear(shown) ?? new Date().getFullYear();
  const year = yearOf(route) ?? latest;
  // A year this device does not know (an old link, a typo) shows the newest final.
  const known = games.has(year);
  const settled = editing || shown.state === 'ready';

  useEffect(() => {
    if (settled && !known && route.name !== 'groupYear' && yearOf(route) !== undefined)
      window.history.replaceState(null, '', routeHash({ name: 'home' }));
  }, [settled, known, route]);

  // Opening one of the groups, from a link too, makes it the group on show.
  const opened = route.name === 'group' || route.name === 'groupYear' ? route.id : undefined;
  useEffect(() => {
    if (opened) choose(opened);
  }, [opened, choose]);

  useEffect(() => {
    const names: Partial<Record<Route['name'], string>> = {
      history: t.nav.history,
      new: t.newFinal.titleStart + t.newFinal.titleEnd,
      groups: t.nav.groups,
      mine: t.nav.mine,
      group: t.nav.groups,
      groupYear: t.nav.groups,
      join: t.join.titleStart + t.join.titleEnd,
      signedIn: t.signIn.titleStart + t.signIn.titleEnd,
      privacy: t.privacy.titleStart + t.privacy.titleEnd,
    };
    const views: Record<FinalView, string> = {
      table: t.nav.results,
      players: t.nav.players,
      stats: t.nav.stats,
      'semi-1': t.stage.semi(1),
      'semi-2': t.stage.semi(2),
      season: t.stage.season,
      settings: t.settings.open,
      reveal: t.reveal.open,
      plan: t.plan.open,
    };
    const page =
      route.name === 'final'
        ? `${views[route.view]} · ${t.final(route.year)}`
        : route.name === 'groupYear'
          ? `${t.nav.groups} · ${route.year}`
          : names[route.name];
    // The tab carries the page, not the name: the mark beside it already says whose it is, and
    // a Latin name beside Hebrew words scrambles the order of the tab (owner, 2026-11-27).
    document.title = page ?? t.brand;
  }, [route, t, latest]);

  return (
    <div className={styles.app}>
      <StarBackground />
      <NavBar route={route} year={shown.games.has(year) ? year : latest} />
      <main className={styles.main}>
        {gate(route, account, shown, editing) ?? screen(route, known, shown.source)}
      </main>
      <footer className={styles.footer}>
        <span>{t.brand}</span>
        <a href={routeHash({ name: 'privacy' })}>{t.privacy.link}</a>
        <span className="num" title={t.version(__APP_VERSION__)}>
          v{__APP_VERSION__}
        </span>
      </footer>
    </div>
  );
}

/** The screens that need the server: a build without one shows home in their place. */
const SERVER_ONLY: readonly Route['name'][] = [
  'groups',
  'mine',
  'group',
  'groupYear',
  'signedIn',
  'join',
];
/** The screens that need no group: the way in, and what is kept about a person. */
const OPEN: readonly Route['name'][] = ['signedIn', 'join', 'privacy'];

/** What stands in place of the screen asked for, for someone who is not in a group yet. */
function gate(route: Route, { state, reload: retry }: Account, shown: Shown, editing: boolean) {
  if (state.kind === 'local') return SERVER_ONLY.includes(route.name) ? <HomeScreen /> : undefined;
  if (OPEN.includes(route.name)) return undefined;
  if (state.kind === 'out') return <OpeningScreen />;
  if (state.kind === 'loading') return <Loading />;
  if (state.kind === 'failed') return <Failed error={state.error} onRetry={() => void retry()} />;
  if (!state.groups.length) return <GroupsScreen />;
  // The group's own pages load what they need; the rest wait for the group on show.
  if (editing || ['groups', 'group', 'groupYear', 'new'].includes(route.name)) return undefined;
  if (shown.state === 'loading') return <Loading />;
  if (shown.state === 'failed')
    return <Failed error={shown.error ?? 'unknown'} onRetry={shown.reload} />;
  return undefined;
}

function screen(route: Route, known: boolean, source: GroupGames | undefined) {
  const home = source ? <GroupHome source={source} /> : <HomeScreen />;
  switch (route.name) {
    case 'home':
      return home;
    case 'history':
      return <HistoryScreen />;
    case 'new':
      return <NewFinalScreen />;
    case 'groups':
      return <GroupsScreen />;
    case 'mine':
      return source ? <MineScreen source={source} /> : home;
    case 'group':
      return <GroupScreen key={route.id} id={route.id} />;
    case 'groupYear':
      return (
        <GroupYearScreen
          key={`${route.id}-${route.year}`}
          id={route.id}
          year={route.year}
          stage={route.stage}
        />
      );
    case 'signedIn':
      return <SignedScreen code={route.code} />;
    case 'privacy':
      return <PrivacyScreen />;
    case 'join':
      return <JoinScreen key={`${route.id}-${route.secret}`} id={route.id} secret={route.secret} />;
    case 'final':
    case 'player':
      if (!known) return home;
      if (route.name === 'player')
        return <ResultsScreen key={route.year} year={route.year} open={route.id} />;
      if (route.view === 'players') return <PlayersScreen key={route.year} year={route.year} />;
      if (route.view === 'stats') return <StatsScreen key={route.year} year={route.year} />;
      if (route.view === 'plan')
        return source ? (
          <GroupPlan source={source} year={route.year} />
        ) : (
          <PlanScreen key={route.year} year={route.year} />
        );
      if (route.view === 'reveal') return <RevealScreen key={route.year} year={route.year} />;
      if (route.view === 'season') return <SeasonScreen key={route.year} year={route.year} />;
      if (route.view === 'settings') return <SettingsScreen key={route.year} year={route.year} />;
      {
        const index = semiIndex(route.view);
        if (index !== undefined)
          return <SemiScreen key={`${route.year}-${index}`} year={route.year} index={index} />;
      }
      return <ResultsScreen key={route.year} year={route.year} />;
  }
}
