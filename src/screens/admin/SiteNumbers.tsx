import type { Overview } from '../../../shared/site';
import { MONTH_DAYS, WEEK_DAYS } from '../../../shared/usage';
import type { Stage } from '../../../shared/years';
import { useI18n } from '../../i18n/context';
import { useStageName } from './useStageName';
import styles from './Overview.module.css';

const EVENINGS: readonly Stage[] = ['semi-1', 'semi-2', 'final'];

/** The site in numbers: groups, people, finished predictions and visits, and never whose. */
export function SiteNumbers({ overview }: { overview: Overview }) {
  const { t } = useI18n();
  const stageName = useStageName();
  const { groups, accounts, year, uses } = overview;
  const line = (label: string, n: number) => (
    <div key={label}>
      <dt>{label}</dt>
      <dd className="num">{n}</dd>
    </div>
  );
  const finished = EVENINGS.flatMap(
    (stage) => year?.finished.filter((f) => f.stage === stage) ?? [],
  );
  return (
    <section className={styles.section} aria-labelledby="numbers">
      <h2 id="numbers" className="section-label">
        {t.site.numbers}
      </h2>
      <div className={styles.numbers}>
        <dl>
          {line(t.site.groups, groups)}
          {line(t.site.accounts, accounts)}
          {year && line(t.site.playing(year.year), year.groups)}
        </dl>
        {year && finished.length > 0 && (
          <>
            <h3 id="finished">{t.site.finished(year.year)}</h3>
            <dl aria-labelledby="finished">
              {finished.map(({ stage, n }) => line(stageName(stage), n))}
            </dl>
          </>
        )}
        {uses && (
          <>
            <h3 id="visits">{t.site.visits}</h3>
            <dl aria-labelledby="visits">
              {line(t.site.visitsIn(WEEK_DAYS), uses.visit.week)}
              {line(t.site.visitsIn(MONTH_DAYS), uses.visit.month)}
              {line(t.site.signedIn, uses.account.month)}
            </dl>
          </>
        )}
      </div>
    </section>
  );
}
