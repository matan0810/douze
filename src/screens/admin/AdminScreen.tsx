import type { OfficialYear } from '../../../shared/official';
import { archive } from '../../domain/archive';
import { routeHash } from '../../domain/routes';
import { nextYear } from '../../domain/yearSetup';
import { useI18n } from '../../i18n/context';
import { Failed } from '../../ui/Failed';
import { Icon } from '../../ui/Icon';
import { Loading } from '../../ui/Loading';
import { PageTitle } from '../../ui/PageTitle';
import list from '../groups/Groups.module.css';
import styles from './Admin.module.css';
import { Brakes } from './Brakes';
import { Health } from './Health';
import { MessageForm } from './MessageForm';
import { OfficialLog } from './OfficialLog';
import { Reports } from './Reports';
import { SiteNumbers } from './SiteNumbers';
import { useOfficial } from './useOfficial';
import { useOverview } from './useOverview';

/** The site's admin: the official years, played by every group, and the site as a whole. */
export function AdminScreen() {
  const { t } = useI18n();
  const { state, reload } = useOfficial();
  const whole = useOverview();
  const { overview, error } = whole;
  if (state.kind === 'loading') return <Loading />;
  if (state.kind === 'failed') return <Failed error={state.error} onRetry={() => void reload()} />;

  const { groups, years } = state.official;
  const known = years.map((y) => y.year);
  const next = nextYear(known, new Date());
  // Years the site's archive holds and the server does not: a server that was never seeded.
  const missing = archive.editions.map((e) => e.year).filter((y) => y < next && !known.includes(y));
  const status = ({ published, draft }: OfficialYear): string => {
    if (!published) return t.admin.onlyDraft;
    const { stages } = published;
    const now = stages.some((s) => s.locked && !s.result)
      ? t.admin.waiting
      : stages.some((s) => s.stage === 'final' && s.result)
        ? t.admin.over
        : t.admin.playing;
    return draft ? `${now} · ${t.admin.hasDraft}` : now;
  };
  const row = (year: number, title: string, hint: string, icon: 'history' | 'plus') => (
    <li key={year}>
      <a className={list.card} href={routeHash({ name: 'adminYear', year })}>
        <Icon name={icon} size={20} />
        <span className={list.name}>
          {title}
          <span className={list.years}>{hint}</span>
        </span>
      </a>
    </li>
  );

  return (
    <div className={styles.page}>
      <PageTitle title={t.admin.title} lead={t.admin.lead(groups)} />
      <div className={styles.stack}>
        <section className={styles.section} aria-labelledby="official">
          <h2 id="official" className="section-label">
            {t.admin.years}
          </h2>
          <ul className={list.list}>
            {row(next, t.admin.prepare(next), t.admin.prepareHint, 'plus')}
            {years.map((y) => row(y.year, t.eurovision(y.year), status(y), 'history'))}
            {missing.map((year) => row(year, t.admin.prepare(year), t.admin.fromArchive, 'plus'))}
          </ul>
        </section>
        <section className={styles.section} aria-labelledby="rehearsal">
          <h2 id="rehearsal" className="section-label">
            {t.rehearsal.section}
          </h2>
          <a className={list.card} href={routeHash({ name: 'rehearsal' })}>
            <Icon name="live" size={20} />
            <span className={list.name}>
              {t.rehearsal.name}
              <span className={list.years}>{t.rehearsal.hint}</span>
            </span>
          </a>
        </section>
        <Reports />
        {error && <Failed error={error} onRetry={() => void whole.reload()} />}
        {overview && (
          <>
            <SiteNumbers overview={overview} />
            <MessageForm {...whole} />
            <Health overview={overview} />
          </>
        )}
        <OfficialLog />
        <Brakes {...whole} />
      </div>
    </div>
  );
}
