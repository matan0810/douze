import { useState } from 'react';
import type { MyGroup } from '../../../shared/accounts';
import { groupData } from '../../export/groupData';
import { saveData, type Kind } from '../../export/saveData';
import { useLocalStorage } from '../../hooks/useLocalStorage';
import { useI18n } from '../../i18n/context';
import { api } from '../../net/api';
import { showing } from '../../state/shown';
import { parseWatched, WATCHED_KEY } from '../../state/watched';
import { Icon } from '../../ui/Icon';
import rows from '../../ui/Rows.module.css';
import { useToast } from '../../ui/toastContext';
import styles from './Settings.module.css';

/** Taking everything home: every year of every group of the account, as it is shown to them now. */
export function DownloadAll({ groups }: { groups: readonly MyGroup[] }) {
  const { t, language } = useI18n();
  const toast = useToast();
  const [watched] = useLocalStorage(WATCHED_KEY, {}, parseWatched);
  const [busy, setBusy] = useState(false);

  const save = async (kind: Kind) => {
    setBusy(true);
    const answers = await Promise.all(groups.map(({ id }) => api.readGames(id)));
    setBusy(false);
    const sources = answers.flatMap((answer) => {
      if (!answer.ok) return [];
      const { games, waiting } = showing(answer.value, watched[answer.value.group.id]);
      return [{ name: answer.value.group.name, games: [...games.values()], waiting }];
    });
    // Never a file that is missing a group without saying so.
    if (sources.length < groups.length) return toast(t.download.failed);
    saveData(kind, groupData(sources, language, new Date()), t, language === 'he');
    toast(t.download.done);
  };
  const row = (kind: Kind, label: string, note: string) => (
    <button type="button" className={rows.row} disabled={busy} onClick={() => void save(kind)}>
      <span>
        {label}
        <span className={styles.note}>{note}</span>
      </span>
      <Icon name="save" size={20} />
    </button>
  );
  return (
    <section className={styles.section} aria-labelledby="download">
      <h2 id="download" className="section-label">
        {t.download.all}
      </h2>
      <p className={styles.muted}>{t.download.allNote}</p>
      <div className={`${rows.box} ${styles.wide}`}>
        {row('xlsx', t.download.xlsx, t.download.xlsxNote)}
        {row('json', t.download.json, t.download.jsonNote)}
      </div>
    </section>
  );
}
