import type { Overview } from '../../../shared/site';
import { useI18n } from '../../i18n/context';
import { useStageName } from './useStageName';
import styles from './Overview.module.css';

/** The site in numbers: how many groups, people and finished predictions, and never whose. */
export function SiteNumbers({ overview }: { overview: Overview }) {
  const { t } = useI18n();
  const stageName = useStageName();
  const { groups, accounts, year } = overview;
  const numbers: [string, string, number][] = [
    ['groups', t.site.groups, groups],
    ['accounts', t.site.accounts, accounts],
    ...(year
      ? [
          ['playing', t.site.playing(year.year), year.groups] as [string, string, number],
          ...year.finished.map(({ stage, n }): [string, string, number] => [
            stage,
            t.site.finished(stageName(stage), year.year),
            n,
          ]),
        ]
      : []),
  ];
  return (
    <section className={styles.section} aria-labelledby="numbers">
      <h2 id="numbers" className="section-label">
        {t.site.numbers}
      </h2>
      <dl className={styles.numbers}>
        {numbers.map(([key, label, n]) => (
          <div key={key}>
            <dt>{label}</dt>
            <dd className="num">{n}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
