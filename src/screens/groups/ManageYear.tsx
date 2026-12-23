import type { GroupGames } from '../../../shared/groups';
import type { YearView } from '../../../shared/years';
import { can } from '../../../shared/capabilities';
import { nextYear } from '../../domain/yearSetup';
import { routeHash } from '../../domain/routes';
import { useI18n } from '../../i18n/context';
import { useGames } from '../../state/context';
import { Icon, type IconName } from '../../ui/Icon';
import styles from './Groups.module.css';

/**
 * The group's years: for a manager, what there is to do in the newest one and opening the
 * next; for everyone, the way to each year's predictions.
 */
export function ManageYear({ source: { group, years } }: { source: GroupGames }) {
  const { t } = useI18n();
  const { games } = useGames();
  const { id } = group;
  const manager = can(group.me.role, 'settings.write');
  const [newest, ...earlier] = [...years].sort((a, b) => b.year - a.year);
  const over = !newest || newest.stages.some((s) => s.stage === 'final' && s.result);
  const next = nextYear(
    years.map((y) => y.year),
    new Date(),
  );
  // Years this device knows and the group does not play: the archive's, for another group.
  const known = [...games.keys()]
    .filter((year) => year !== next && !years.some((y) => y.year === year))
    .sort((a, b) => b - a);
  const row = (icon: IconName, title: string, hint: string, href: string) => (
    <li key={href}>
      <a className={styles.card} href={href}>
        <Icon name={icon} size={20} />
        <span className={styles.name}>
          {title}
          <span className={styles.years}>{hint}</span>
        </span>
      </a>
    </li>
  );
  const toYear = (year: YearView) => {
    // Straight to the stage whose result is waited for.
    const waiting = year.stages.find((s) => s.locked && !s.result);
    return routeHash({
      name: 'groupYear',
      id,
      year: year.year,
      stage: waiting?.stage ?? year.stages[0]?.stage ?? 'final',
    });
  };
  const setup = (year: number) => routeHash({ name: 'setup', id, year });
  const links = (list: readonly number[], href: (year: number) => string, label: string) =>
    list.length > 0 && (
      <p className={styles.chips}>
        <span className={styles.muted}>{label}</span>
        {list.map((year) => (
          <a key={year} className="btn btn-line num" href={href(year)}>
            {year}
          </a>
        ))}
      </p>
    );

  return (
    <section className={styles.section} aria-labelledby="years">
      <h2 id="years" className="section-label">
        {newest ? t.eurovision(newest.year) : t.groupYear.years}
      </h2>
      <ul className={styles.list}>
        {newest &&
          (manager ? (
            <>
              {row('history', t.setup.details, t.setup.detailsHint, setup(newest.year))}
              {row('results', t.manage.results, resultsHint(newest), toYear(newest))}
            </>
          ) : (
            row('plan', t.manage.predictions, '', toYear(newest))
          ))}
        {manager && over && row('plus', t.setup.openYear(next), t.setup.openYearHint, setup(next))}
        {!newest && !manager && <li className="empty frame">{t.groupYear.noYears}</li>}
      </ul>
      {links(
        earlier.map((y) => y.year),
        (year) => routeHash({ name: 'groupYear', id, year, stage: 'final' }),
        t.manage.earlier,
      )}
      {manager && links(known, setup, t.manage.fromArchive)}
    </section>
  );

  function resultsHint({ stages }: YearView): string {
    if (stages.every((s) => s.result)) return t.manage.resultsIn;
    return stages.some((s) => s.locked && !s.result) ? t.manage.resultsNow : t.manage.resultsLater;
  }
}
