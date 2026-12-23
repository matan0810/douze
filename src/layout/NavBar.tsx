import type { Route } from '../domain/routes';
import { routeHash } from '../domain/routes';
import { useI18n } from '../i18n/context';
import { useAccount } from '../state/account';
import { Icon, type IconName } from '../ui/Icon';
import { Wordmark } from '../ui/Wordmark';
import { AccountMenu } from './AccountMenu';
import { GroupPill } from './GroupPill';
import styles from './NavBar.module.css';

interface Props {
  route: Route;
  /** The final the year-bound links lead to. */
  year: number;
}

/**
 * The bar on top of every page: the name, the group, the screens and the person. On a phone
 * the screens are tabs at the foot of the screen, under the thumb, with their words.
 */
export function NavBar({ route, year }: Props) {
  const { t, language, setLanguage } = useI18n();
  const { state } = useAccount();
  const view = route.name === 'final' ? route.view : route.name === 'player' ? 'table' : null;
  const local = state.kind === 'local';
  // Someone who is in no group yet has nowhere to go but to open or join one.
  const inside = state.kind !== 'out' && !(state.kind === 'ready' && !state.groups.length);
  const links: { icon: IconName; label: string; hash: string; on: boolean }[] = [
    { icon: 'home', label: t.nav.home, hash: '#/', on: route.name === 'home' },
    // Without a server, predictions are entered on the players page of this device.
    local
      ? {
          icon: 'players',
          label: t.nav.players,
          hash: routeHash({ name: 'final', year, view: 'players' }),
          on: view === 'players',
        }
      : {
          icon: 'plan',
          label: t.nav.mine,
          hash: routeHash({ name: 'mine' }),
          on: route.name === 'mine' || route.name === 'groupYear' || view === 'plan',
        },
    {
      icon: 'results',
      label: t.nav.results,
      hash: routeHash({ name: 'final', year, view: 'table' }),
      on:
        route.name === 'history' ||
        ['table', 'semi-1', 'semi-2', 'season', 'reveal'].some((v) => v === view),
    },
    {
      icon: 'stats',
      label: t.nav.stats,
      hash: routeHash({ name: 'final', year, view: 'stats' }),
      on: view === 'stats',
    },
  ];

  return (
    <header className={styles.bar}>
      <div className={styles.inner}>
        <a
          href="#/"
          className={styles.brand}
          aria-current={route.name === 'home' ? 'page' : undefined}
        >
          <Wordmark size="bar" />
        </a>
        <GroupPill />
        {inside && (
          <nav className={styles.links} aria-label={t.nav.label}>
            {links.map((link) => (
              <a
                key={link.hash}
                href={link.hash}
                className={`${styles.link} ${link.on ? styles.on : ''}`}
                aria-current={link.on ? 'page' : undefined}
              >
                <Icon name={link.icon} size={20} />
                <span>{link.label}</span>
              </a>
            ))}
          </nav>
        )}
        <div className={styles.end}>
          {local || state.kind === 'out' ? (
            <button
              type="button"
              className={styles.language}
              aria-label={t.switchLanguageLabel}
              onClick={() => setLanguage(language === 'he' ? 'en' : 'he')}
            >
              {t.switchLanguage}
            </button>
          ) : (
            <AccountMenu />
          )}
        </div>
      </div>
    </header>
  );
}
