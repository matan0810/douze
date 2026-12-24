import { useState } from 'react';
import { countryById } from '../../domain/archive';
import { songAfter } from '../../domain/plan';
import { useI18n } from '../../i18n/context';
import { adminApi } from '../../net/api';
import { useSite } from '../../state/site';
import { Flag } from '../../ui/Flag';
import { useToast } from '../../ui/toastContext';
import list from '../groups/Groups.module.css';
import styles from './SongControl.module.css';

/**
 * The song on stage, told by the admin as the evening goes: planning mode moves to it on
 * every phone. One button leads through the running order; a tap on any song corrects it.
 */
export function SongControl({ year, order }: { year: number; order: readonly string[] }) {
  const { t, language } = useI18n();
  const toast = useToast();
  const { news, show } = useSite();
  const [busy, setBusy] = useState(false);
  const now = news.song?.year === year ? news.song.country : undefined;
  const next = songAfter(order, now);
  const name = (id: string) => countryById.get(id)?.name[language] ?? id;

  const put = async (country: string | null) => {
    setBusy(true);
    const answer = await adminApi.setSong(year, country);
    setBusy(false);
    if (answer.ok) show(answer.value.news);
    else toast(t.errors[answer.error]);
  };

  return (
    <div className={styles.control} role="group" aria-label={t.site.song}>
      <h4 className={styles.title}>{t.site.song}</h4>
      <p className={list.muted} aria-live="polite">
        {now ? t.site.songNow(name(now), order.indexOf(now) + 1, order.length) : t.site.songHint}
      </p>
      <div className={list.actions}>
        {next && (
          <button
            type="button"
            className="btn btn-primary"
            disabled={busy}
            onClick={() => void put(next)}
          >
            {now ? t.site.nextSong(name(next)) : t.site.firstSong(name(next))}
          </button>
        )}
        {now && (
          <button
            type="button"
            className="btn btn-line"
            disabled={busy}
            onClick={() => void put(null)}
          >
            {t.site.endSongs}
          </button>
        )}
      </div>
      {now && (
        <ol className={styles.songs}>
          {order.map((id, i) => (
            <li key={id}>
              <button
                type="button"
                className={id === now ? `${styles.song} ${styles.now}` : styles.song}
                aria-pressed={id === now}
                disabled={busy}
                onClick={() => void put(id)}
              >
                <span className="num">{i + 1}</span>
                <Flag country={countryById.get(id)} size="sm" />
                {name(id)}
              </button>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
