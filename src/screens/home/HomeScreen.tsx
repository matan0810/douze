import { gameStandings } from '../../domain/stats';
import { routeHash } from '../../domain/routes';
import { useI18n } from '../../i18n/context';
import { useGames } from '../../state/context';
import { Icon, type IconName } from '../../ui/Icon';
import { Sticker } from '../../ui/Sticker';
import { Wordmark } from '../../ui/Wordmark';
import { Countdown } from './Countdown';
import { ScoringRules } from './ScoringRules';
import styles from './HomeScreen.module.css';

/** The front page of a build without a server: the last winner, the way in, the scoring. */
export function HomeScreen() {
  const { t, language } = useI18n();
  const { games, years } = useGames();
  const year = years[0] ?? new Date().getFullYear();
  const game = games.get(year);
  const leader = game ? gameStandings(game)[0] : undefined;
  const leaderName = leader && game?.players.find((p) => p.id === leader.player)?.name;
  const size = game?.finalists.length || 25;
  const hash = (view: 'players' | 'table') => routeHash({ name: 'final', year, view });
  const ways: { icon: IconName; title: string; text: string; action: string; href: string }[] = [
    {
      icon: 'players',
      title: t.home.playersTitle,
      text: t.home.playersText,
      action: t.home.playersAction,
      href: hash('players'),
    },
    {
      icon: 'results',
      title: t.home.resultsTitle,
      text: t.home.resultsText,
      action: t.home.resultsAction,
      href: hash('table'),
    },
  ];

  return (
    <div className={styles.page}>
      <section className={`${styles.hero} rise`}>
        <span className={`eyebrow text-brand ${styles.eyebrow}`}>{t.eyebrow.home(year)}</span>
        <div className={styles.stage}>
          <h1 className={styles.title}>
            <Wordmark size="hero" />
          </h1>
          {game && (
            <span className={styles.facts} aria-hidden="true">
              <span className={`${styles.fact} ${styles.factA}`}>
                <Sticker delay={0.5}>{t.facts.countries(game.finalists.length)}</Sticker>
              </span>
              <span className={`${styles.fact} ${styles.factB}`}>
                <Sticker delay={0.7}>{t.facts.players(game.players.length)}</Sticker>
              </span>
              <span className={`${styles.fact} ${styles.factC}`}>
                <Sticker tone="gold" delay={0.9}>
                  {t.final(year)}
                </Sticker>
              </span>
            </span>
          )}
        </div>
        <p className={styles.slogan}>{t.slogan}</p>
        <p className={styles.lead}>{t.heroLine}</p>
        <Countdown />
        {leader && leaderName && (
          <a href={hash('table')} className={styles.champion}>
            <Icon name="crown" size={16} />
            <span>
              {t.final(year)} · <strong>{leaderName[language]}</strong> ·{' '}
              <span className="num">{t.points(leader.total)}</span>
            </span>
          </a>
        )}
      </section>

      <section className={`${styles.ways} rise`} style={{ animationDelay: '0.15s' }}>
        {ways.map((way) => (
          <a key={way.href} href={way.href} className={styles.way}>
            <span className={styles.icon}>
              <Icon name={way.icon} size={26} />
            </span>
            <h2>{way.title}</h2>
            <p>{way.text}</p>
            <span className={`btn btn-primary ${styles.action}`}>{way.action}</span>
          </a>
        ))}
      </section>

      <ScoringRules size={size} />
    </div>
  );
}
