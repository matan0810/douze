import type { Mark } from '../../domain/marks';
import { routeHash } from '../../domain/routes';
import type { Standing } from '../../domain/scoring';
import { canShareFiles, downloadBlob, fileName, shareFile } from '../../export/download';
import { drawShareImage } from '../../export/shareImage';
import { useI18n } from '../../i18n/context';
import { Icon } from '../../ui/Icon';
import { useToast } from '../../ui/toastContext';
import styles from './ResultsScreen.module.css';

interface Props {
  year: number;
  table: Standing[];
  names: ReadonlyMap<string, string>;
  mark: (id: string) => Mark;
}

/** What can be done with a table: watch how it came to be, or send it on as a picture. */
export function ResultsActions({ year, table, names, mark }: Props) {
  const { t, language } = useI18n();
  const toast = useToast();

  const share = async () => {
    const title = t.results.imageTitle(year);
    const over = t.results.champion(year);
    const blob = await drawShareImage({ over, table, names, mark, t, language });
    if (!blob) return toast(t.shareFailed);
    // ASCII only: some browsers save a Hebrew name as "download".
    const file = fileName(`douze-${year}`, 'png');
    if (canShareFiles() && (await shareFile(blob, file, title))) return;
    downloadBlob(blob, file);
  };

  return (
    <div className={styles.actions}>
      <a className="stage-cta" href={routeHash({ name: 'final', year, view: 'reveal' })}>
        {t.reveal.open}
      </a>
      <button type="button" className={styles.share} onClick={() => void share()}>
        <Icon name="image" size={18} />
        {t.results.shareImage}
      </button>
    </div>
  );
}
