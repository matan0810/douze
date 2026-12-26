import { useEffect, useState } from 'react';
import type { KeptReport } from '../../../shared/reports';
import { useI18n } from '../../i18n/context';
import { adminApi, type Failure, type Result } from '../../net/api';
import { useAsk } from '../../ui/askContext';
import { Failed } from '../../ui/Failed';
import { useToast } from '../../ui/toastContext';
import list from '../groups/Groups.module.css';
import styles from './Overview.module.css';

/** What people wrote of something that went wrong, newest first, until each is handled. */
export function Reports() {
  const { t, language } = useI18n();
  const ask = useAsk();
  const toast = useToast();
  const [reports, setReports] = useState<KeptReport[]>();
  const [error, setError] = useState<Failure>();
  const when = new Intl.DateTimeFormat(language, { dateStyle: 'medium', timeStyle: 'short' });

  const show = (answer: Result<KeptReport[]>) => {
    if (answer.ok) setReports(answer.value);
    setError(answer.ok ? undefined : answer.error);
  };
  useEffect(() => {
    void adminApi.reports().then(show);
  }, []);

  const handled = async (id: string) => {
    if (!(await ask({ text: t.report.handledConfirm, yes: t.report.handledYes, danger: true })))
      return;
    const answer = await adminApi.deleteReport(id);
    if (answer.ok) show(answer);
    else toast(t.errors[answer.error]);
  };

  return (
    <section className={styles.section} aria-labelledby="reports">
      <h2 id="reports" className="section-label">
        {t.report.list}
      </h2>
      {error && <Failed error={error} onRetry={() => void adminApi.reports().then(show)} />}
      {reports?.length === 0 && <p className={list.muted}>{t.report.none}</p>}
      {!!reports?.length && (
        <ul className={list.list}>
          {reports.map(({ id, words, screen, version, at }) => (
            <li key={id} className={styles.report}>
              <p dir="auto">{words}</p>
              <span className={list.muted}>
                {when.format(at)} · <bdi dir="ltr">{`${screen} · ${version}`}</bdi>
              </span>
              <button type="button" className="btn btn-line" onClick={() => void handled(id)}>
                {t.report.handled}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
