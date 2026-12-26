import type { Game } from '../../domain/game';
import { groupData } from '../../export/groupData';
import { saveData, type Kind } from '../../export/saveData';
import { useI18n } from '../../i18n/context';
import { useShown } from '../../state/shown';
import { useToast } from '../../ui/toastContext';
import styles from './ResultsScreen.module.css';

/** Taking one year of the group home; all of them are in the settings. */
export function DownloadYear({ game }: { game: Game }) {
  const { t, language } = useI18n();
  const toast = useToast();
  const { source, waiting } = useShown();
  if (!source) return null;
  const save = (kind: Kind) => {
    const from = { name: source.group.name, games: [game], waiting };
    saveData(kind, groupData([from], language, new Date()), t, language === 'he', game.year);
    toast(t.download.done);
  };
  return (
    <div className={styles.download} role="group" aria-labelledby="download">
      <span id="download">{t.download.year(game.year)}</span>
      <button type="button" className="btn btn-quiet" onClick={() => save('xlsx')}>
        {t.download.excel}
      </button>
      <button type="button" className="btn btn-quiet" onClick={() => save('json')}>
        JSON
      </button>
    </div>
  );
}
