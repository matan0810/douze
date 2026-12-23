import { can } from '../../../shared/capabilities';
import type { GroupGames } from '../../../shared/groups';
import { isYearOver, type YearView } from '../../../shared/years';
import { routeHash } from '../../domain/routes';
import { useI18n } from '../../i18n/context';
import { Icon } from '../../ui/Icon';
import styles from './Groups.module.css';
import { YearChoices } from './YearChoices';

/**
 * The group's years. The years themselves are official, the same in every group; a manager
 * chooses only how this group plays the newest one, until it is over.
 */
export function ManageYear({ source: { group, years } }: { source: GroupGames }) {
  const { t } = useI18n();
  const { id } = group;
  const [newest, ...earlier] = [...years].sort((a, b) => b.year - a.year);
  const toYear = ({ year, stages }: YearView) => {
    // Straight to the stage still open, or the one whose result is waited for.
    const stage = stages.find((s) => !s.locked) ?? stages.find((s) => !s.result) ?? stages[0];
    return routeHash({ name: 'groupYear', id, year, stage: stage?.stage ?? 'final' });
  };

  return (
    <section className={styles.section} aria-labelledby="years">
      <h2 id="years" className="section-label">
        {newest ? t.eurovision(newest.year) : t.groupYear.years}
      </h2>
      {newest ? (
        <>
          <a className={styles.card} href={toYear(newest)}>
            <Icon name="plan" size={20} />
            <span className={styles.name}>{t.manage.predictions}</span>
          </a>
          {can(group.me.role, 'settings.write') &&
            (isYearOver(newest.stages) ? (
              <p className={styles.muted}>{t.manage.over}</p>
            ) : (
              <YearChoices group={id} view={newest} />
            ))}
        </>
      ) : (
        <p className="empty frame">{t.groupYear.noYears}</p>
      )}
      {earlier.length > 0 && (
        <p className={styles.chips}>
          <span className={styles.muted}>{t.manage.earlier}</span>
          {earlier.map(({ year }) => (
            <a
              key={year}
              className="btn btn-line num"
              href={routeHash({ name: 'groupYear', id, year, stage: 'final' })}
            >
              {year}
            </a>
          ))}
        </p>
      )}
    </section>
  );
}
