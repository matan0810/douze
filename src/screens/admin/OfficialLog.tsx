import { useState } from 'react';
import type { OfficialLogEntry } from '../../../shared/official';
import { isId } from '../../../shared/ids';
import { isStage } from '../../../shared/years';
import { useI18n } from '../../i18n/context';
import { officialApi } from '../../net/api';
import { useToast } from '../../ui/toastContext';
import list from '../groups/Groups.module.css';
import { useStageName } from './useStageName';

/** What the admin did to the official years, newest first, read when asked for. */
export function OfficialLog() {
  const { t, language } = useI18n();
  const toast = useToast();
  const stageName = useStageName();
  const [entries, setEntries] = useState<OfficialLogEntry[] | null>(null);
  const when = new Intl.DateTimeFormat(language, { dateStyle: 'short', timeStyle: 'short' });
  const subject = (raw: string) => {
    if ([raw].some(isId)) return <bdi>{raw}</bdi>;
    const [year = '', stage] = raw.split(' ');
    return isStage(stage) ? `${stageName(stage)} ${year}` : year;
  };

  return (
    <section className={list.section} aria-labelledby="log">
      <h2 id="log" className="section-label">
        {t.group.audit}
      </h2>
      {entries === null ? (
        <div className={list.actions}>
          <button
            type="button"
            className="btn btn-line"
            onClick={async () => {
              const answer = await officialApi.log();
              if (answer.ok) setEntries(answer.value);
              else toast(t.errors[answer.error]);
            }}
          >
            {t.group.auditShow}
          </button>
        </div>
      ) : entries.length === 0 ? (
        <p className={list.muted}>{t.group.auditEmpty}</p>
      ) : (
        <ul className={list.log}>
          {entries.map((e, i) => (
            <li key={`${e.at}-${i}`}>
              <span className={list.muted}>{when.format(e.at)}</span> {t.admin.action[e.action]}{' '}
              {subject(e.subject)}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
