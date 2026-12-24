import { useState, type FormEvent } from 'react';
import { MESSAGE_MAX } from '../../../shared/site';
import { useI18n } from '../../i18n/context';
import { adminApi } from '../../net/api';
import list from '../groups/Groups.module.css';
import styles from './Admin.module.css';
import type { Whole } from './useOverview';

/** How long a message can stay, in days. */
const DAYS = [1, 3, 7, 30] as const;
const DAY_MS = 24 * 60 * 60 * 1000;

/** One line to everyone, at the top of the site for as long as it is chosen to stay. */
export function MessageForm({ overview, busy, run }: Whole) {
  const { t, language } = useI18n();
  const [he, setHe] = useState('');
  const [en, setEn] = useState('');
  const [days, setDays] = useState<number>(1);
  const now = overview?.news.message;
  const when = new Intl.DateTimeFormat(language, { dateStyle: 'medium', timeStyle: 'short' });

  const save = async (event: FormEvent) => {
    event.preventDefault();
    const message = { he, en: en.trim() || null, until: Date.now() + days * DAY_MS };
    if (!(await run(adminApi.setMessage(message), t.site.messageUp))) return;
    setHe('');
    setEn('');
  };

  return (
    <section className={styles.section} aria-labelledby="message">
      <h2 id="message" className="section-label">
        {t.site.message}
      </h2>
      {now ? (
        <>
          <p>
            <strong lang="he" dir="auto">
              {now.he}
            </strong>
            {now.en && (
              <>
                <br />
                <span lang="en" dir="auto">
                  {now.en}
                </span>
              </>
            )}
          </p>
          <p className={list.muted}>{t.site.until(when.format(now.until))}</p>
          <div className={list.actions}>
            <button
              type="button"
              className="btn btn-line"
              disabled={busy}
              onClick={() => void run(adminApi.clearMessage(), t.site.messageDown)}
            >
              {t.site.takeDown}
            </button>
          </div>
        </>
      ) : (
        <form className={list.form} onSubmit={(e) => void save(e)}>
          <p className={list.muted}>{t.site.messageHint}</p>
          <label className={list.field}>
            {t.site.inHebrew}
            <input
              className="input"
              lang="he"
              dir="auto"
              value={he}
              maxLength={MESSAGE_MAX}
              required
              onChange={(e) => setHe(e.target.value)}
            />
          </label>
          <label className={list.field}>
            {t.site.inEnglish}
            <input
              className="input"
              lang="en"
              dir="auto"
              value={en}
              maxLength={MESSAGE_MAX}
              onChange={(e) => setEn(e.target.value)}
            />
          </label>
          <div className={styles.count} role="group" aria-label={t.site.stays}>
            <span className={styles.countLabel}>{t.site.stays}</span>
            {DAYS.map((n) => (
              <button
                key={n}
                type="button"
                className={n === days ? `${styles.option} ${styles.on}` : styles.option}
                aria-pressed={n === days}
                onClick={() => setDays(n)}
              >
                {t.site.days(n)}
              </button>
            ))}
          </div>
          <div className={list.actions}>
            <button type="submit" className="btn btn-primary" disabled={busy || !he.trim()}>
              {t.site.putUp}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
