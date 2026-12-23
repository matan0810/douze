import { archive } from '../../domain/archive';
import { groupPieces } from '../../domain/pieces';
import { routeHash } from '../../domain/routes';
import type { Standing } from '../../domain/scoring';
import { canShareFiles, downloadBlob, fileName, shareFile } from '../../export/download';
import { drawShareImage } from '../../export/shareImage';
import { useI18n } from '../../i18n/context';
import { useShown } from '../../state/shown';
import { Icon } from '../../ui/Icon';
import { useToast } from '../../ui/toastContext';
import styles from './ResultsScreen.module.css';

interface Props {
  year: number;
  table: Standing[];
  names: ReadonlyMap<string, string>;
}

/** What can be done with a table: watch how it came to be, or send it on as a picture. */
export function ResultsActions({ year, table, names }: Props) {
  const { t } = useI18n();
  const toast = useToast();
  const members = useShown().source?.group.members ?? [];

  const share = async () => {
    const title = t.results.imageTitle(year);
    const pieces = groupPieces(members, archive.players);
    const blob = await drawShareImage({ title, table, names, pieces, t });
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
