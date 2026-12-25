import type { Overview } from '../../../shared/site';
import { FREE } from '../../../shared/free';
import { useI18n } from '../../i18n/context';
import { ErrorList } from './ErrorList';
import styles from './Overview.module.css';

/**
 * What runs, since when, how full the database is, and what went wrong, on the server and on
 * people's devices.
 */
export function Health({ overview }: { overview: Overview }) {
  const { t, language } = useI18n();
  const { version, deployedAt, bytes, errors, deviceErrors } = overview;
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
      <ErrorList
        title={t.site.errors}
        none={t.site.noErrors}
        lines={errors.map((e) => ({ ...e, what: `${e.path} · ${e.kind}` }))}
      />
      <ErrorList
        title={t.site.deviceErrors}
        none={t.site.noDeviceErrors}
        lines={deviceErrors.map((e) => ({
          ...e,
          what: `${e.screen} · ${e.kind} · ${e.version} · ${e.place}`,
        }))}
      />
    </section>
  );
}
