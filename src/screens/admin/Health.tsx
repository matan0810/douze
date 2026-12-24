import type { Overview } from '../../../shared/site';
import { FREE } from '../../../shared/free';
import { useI18n } from '../../i18n/context';
import list from '../groups/Groups.module.css';
import styles from './Overview.module.css';

/** What runs, since when, how full the database is, and what went wrong on the server. */
export function Health({ overview }: { overview: Overview }) {
  const { t, language } = useI18n();
  const { version, deployedAt, bytes, errors } = overview;
  const when = new Intl.DateTimeFormat(language, { dateStyle: 'medium', timeStyle: 'short' });
  const size = new Intl.NumberFormat(language, { maximumFractionDigits: 1 });
  const share = new Intl.NumberFormat(language, { style: 'percent', maximumFractionDigits: 1 });
  const rows: [string, string][] = [
    [t.site.siteVersion, `${__APP_VERSION__} · ${when.format(__BUILT_AT__)}`],
    [
      t.site.serverVersion,
      version && deployedAt ? `${version} · ${when.format(deployedAt)}` : t.site.unknown,
    ],
    ...(bytes === null
      ? []
      : [
          [
            t.site.database,
            t.site.used(size.format(bytes / 1e6), share.format(bytes / FREE.databaseBytes)),
          ] as [string, string],
        ]),
  ];
  return (
    <section className={styles.section} aria-labelledby="health">
      <h2 id="health" className="section-label">
        {t.site.health}
      </h2>
      <dl className={styles.facts}>
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>
              <bdi>{value}</bdi>
            </dd>
          </div>
        ))}
      </dl>
      {errors.length === 0 ? (
        <p className={list.muted}>{t.site.noErrors}</p>
      ) : (
        <>
          <h3 className={styles.sub}>{t.site.errors}</h3>
          <ul className={list.log}>
            {errors.map((e) => (
              <li key={`${e.path} ${e.kind}`}>
                <span className={list.muted}>{when.format(e.lastAt)}</span>{' '}
                <bdi dir="ltr">
                  {e.path} · {e.kind}
                </bdi>{' '}
                <span className="num">×{e.count}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
