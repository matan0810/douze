import { useEffect } from 'react';
import { routeHash, semiIndex, type FinalView, type Route } from './domain/routes';
import { useRoute } from './hooks/useRoute';
import { useI18n } from './i18n/context';
import { RehearsalBar } from './layout/RehearsalBar';
import { NavBar } from './layout/NavBar';
import { SiteMessage } from './layout/SiteMessage';
import { AboutScreen } from './screens/about/AboutScreen';
import { AdminScreen } from './screens/admin/AdminScreen';
import { RehearsalScreen } from './screens/admin/RehearsalScreen';
import { AdminYearScreen } from './screens/admin/AdminYearScreen';
import { GroupYearScreen } from './screens/groupYear/GroupYearScreen';
import { GroupScreen } from './screens/groups/GroupScreen';
import { GroupsScreen } from './screens/groups/GroupsScreen';
import { PrivacyLink } from './ui/PrivacyLink';
import { SignedScreen } from './screens/groups/SignedScreen';
import { JoinScreen } from './screens/groups/JoinScreen';
import { GuideScreen } from './screens/guide/GuideScreen';
import { HistoryScreen } from './screens/history/HistoryScreen';
import { GroupHome } from './screens/home/GroupHome';
import { MineScreen } from './screens/mine/MineScreen';
import { OpeningScreen } from './screens/opening/OpeningScreen';
import { GroupPlan } from './screens/plan/GroupPlan';
import { RevealScreen } from './screens/reveal/RevealScreen';
import { SeasonScreen } from './screens/season/SeasonScreen';
import { SemiScreen } from './screens/semi/SemiScreen';
import { Invitation } from './screens/results/Invitation';
import { ResultsScreen } from './screens/results/ResultsScreen';
import { SettingsScreen } from './screens/settings/SettingsScreen';
import { StatsScreen } from './screens/stats/StatsScreen';
import { countUses } from './net/uses';
import { useAccount, useIsAdmin, type Account } from './state/account';
import { useRehearsal } from './state/rehearsal';
import { RehearsalProvider } from './state/RehearsalProvider';
import { resultYear, useShown, type Shown } from './state/shown';
import { ErrorBoundary } from './ui/ErrorBoundary';
import { Failed } from './ui/Failed';
import { Loading } from './ui/Loading';
import styles from './App.module.css';

function yearOf(route: Route): number | undefined {
  return 'year' in route ? route.year : undefined;
}

/** The ceremony and planning mode fill the screen: no word from the admin over them. */
const FULL_STAGE: readonly (FinalView | undefined)[] = ['reveal', 'plan'];

function viewOf(route: Route): FinalView | undefined {
  return route.name === 'final' ? route.view : undefined;
}

export function App() {
  const route = useRoute();
  return (
    <RehearsalProvider route={route}>
      <Site route={route} />
    </RehearsalProvider>
  );
}

function Site({ route }: { route: Route }) {
  const { t } = useI18n();
  const shown = useShown();
  const account = useAccount();
  const admin = useIsAdmin();
  const { on: rehearsing } = useRehearsal();
  const { choose } = account;
  const latest = resultYear(shown) ?? new Date().getFullYear();
  const year = yearOf(route) ?? latest;
  // A year the group does not play (an old link, a typo) shows home.
  const known = shown.games.has(year);
  const settled = shown.state === 'ready';

  useEffect(() => {
    if (settled && !known && (route.name === 'final' || route.name === 'player'))
      window.history.replaceState(null, '', routeHash({ name: 'home' }));
  }, [settled, known, route]);

  // Counted once it is known who is here: the admin's own visits are left out.
  const here = account.state.kind;
  useEffect(() => {
    if (here === 'out') countUses(['visit']);
    else if (here === 'ready' && !admin) countUses(['visit', 'account']);
  }, [here, admin]);

  // Opening one of the groups, from a link too, makes it the group on show; a made-up one never.
  const opened =
    !rehearsing && OWN_GROUP.includes(route.name) && 'id' in route ? route.id : undefined;
  useEffect(() => {
    if (opened) choose(opened);
  }, [opened, choose]);

  useEffect(() => {
    const names: Partial<Record<Route['name'], string>> = {
      history: t.nav.history,
      groups: t.nav.groups,
      mine: t.nav.mine,
      group: t.account.theGroup,
      groupYear: t.nav.groups,
      join: t.join.title,
      signedIn: t.signIn.title,
      settings: t.accountPage.title,
      guide: t.guide.title,
      about: t.about.title,
      admin: t.admin.open,
      rehearsal: t.rehearsal.name,
    };
    const views: Record<FinalView, string> = {
      table: t.nav.results,
      stats: t.nav.stats,
      'semi-1': t.stage.semi(1),
      'semi-2': t.stage.semi(2),
      season: t.stage.season,
      reveal: t.reveal.open,
      plan: t.plan.open,
    };
    const page =
      route.name === 'final'
        ? `${views[route.view]} · ${t.final(route.year)}`
        : route.name === 'groupYear'
          ? `${t.nav.groups} · ${route.year}`
          : route.name === 'adminYear'
            ? `${t.admin.open} · ${route.year}`
            : names[route.name];
    // The tab carries the page, not the name: the mark beside it already says whose it is, and
    // a Latin name beside Hebrew words scrambles the order of the tab (owner, 2026-11-27).
    document.title = page ?? t.brand;
  }, [route, t, latest]);

  return (
    <div className={styles.app}>
      <NavBar route={route} year={shown.games.has(year) ? year : latest} />
      <main className={styles.main}>
        {rehearsing ? <RehearsalBar /> : !FULL_STAGE.includes(viewOf(route)) && <SiteMessage />}
        <ErrorBoundary at={routeHash(route)}>
          {(rehearsing ? undefined : gate(route, account, shown)) ??
            screen(route, known, shown, admin)}
        </ErrorBoundary>
      </main>
      <footer className={styles.footer}>
        <span>{t.brand}</span>
        {/* Once on a page: About has its own row for it. */}
        {route.name !== 'about' && <PrivacyLink />}
        <span className="num" title={t.version(__APP_VERSION__)}>
          v{__APP_VERSION__}
        </span>
      </footer>
    </div>
  );
}

/** The pages of one group, by its address: they load what they need themselves. */
const OWN_GROUP: readonly Route['name'][] = ['group', 'groupYear'];
/** The official years and the rehearsal, for the site's admin alone; anyone else sees home at their address. */
const ADMIN: readonly Route['name'][] = ['admin', 'adminYear', 'rehearsal'];
/** The screens that need no group: the way in, and what the site is. */
const OPEN: readonly Route['name'][] = ['signedIn', 'join', 'guide', 'about'];

/** What stands in place of the screen asked for, for someone who is not in a group yet. */
function gate(route: Route, { state, reload: retry }: Account, shown: Shown) {
  if (OPEN.includes(route.name)) return undefined;
  if (state.kind === 'out') return <OpeningScreen />;
  // The account's own page works with no group, and while the groups cannot be read.
  if (route.name === 'settings') return undefined;
  if (state.kind === 'loading') return <Loading />;
  if (state.kind === 'failed') return <Failed error={state.error} onRetry={() => void retry()} />;
  if (state.admin && ADMIN.includes(route.name)) return undefined;
  if (!state.groups.length) return <GroupsScreen />;
  // The group's own pages load what they need; the rest wait for the group on show.
  if (route.name === 'groups' || OWN_GROUP.includes(route.name)) return undefined;
  if (shown.state === 'loading') return <Loading />;
  if (shown.state === 'failed')
    return <Failed error={shown.error ?? 'unknown'} onRetry={shown.reload} />;
  return undefined;
}

/** The views of a final that say how it ended: before its ceremony they are an invitation. */
const ENDINGS: readonly FinalView[] = ['table', 'stats', 'season'];

function screen(route: Route, known: boolean, { source, waiting }: Shown, admin: boolean) {
  const home = source ? <GroupHome source={source} /> : null;
  switch (route.name) {
    case 'home':
      return home;
    case 'history':
      return <HistoryScreen />;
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
    case 'admin':
      return admin ? <AdminScreen /> : home;
    case 'adminYear':
      return admin ? <AdminYearScreen key={route.year} year={route.year} /> : home;
    case 'rehearsal':
      return admin ? <RehearsalScreen /> : home;
    case 'signedIn':
      return <SignedScreen code={route.code} />;
    case 'settings':
      return <SettingsScreen />;
    case 'guide':
      return <GuideScreen at={route.at} />;
    case 'about':
      return <AboutScreen />;
    case 'join':
      return <JoinScreen key={`${route.id}-${route.secret}`} id={route.id} secret={route.secret} />;
    case 'final':
    case 'player':
      if (!known) return home;
      if (route.year === waiting && (route.name === 'player' || ENDINGS.includes(route.view)))
        return <Invitation year={route.year} />;
      if (route.name === 'player')
        return <ResultsScreen key={route.year} year={route.year} open={route.id} />;
      if (route.view === 'stats') return <StatsScreen key={route.year} year={route.year} />;
      if (route.view === 'plan')
        return source ? <GroupPlan source={source} year={route.year} /> : home;
      if (route.view === 'reveal') return <RevealScreen key={route.year} year={route.year} />;
      if (route.view === 'season') return <SeasonScreen key={route.year} year={route.year} />;
      {
        const index = semiIndex(route.view);
        if (index !== undefined)
          return <SemiScreen key={`${route.year}-${index}`} year={route.year} index={index} />;
      }
      return <ResultsScreen key={route.year} year={route.year} />;
  }
}
