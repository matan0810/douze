import { saveData, type Kind } from '../../export/saveData';
import { groupData } from '../../export/groupData';
import { useI18n } from '../../i18n/context';
import { useShown } from '../../state/shown';
import { Icon } from '../../ui/Icon';
import { useToast } from '../../ui/toastContext';
import rows from '../../ui/Rows.module.css';
import styles from './Groups.module.css';

/** Taking the group's years home, as a spreadsheet or as JSON: for everyone, what they may see. */
export function DownloadData() {
  const { t, language } = useI18n();
  const toast = useToast();
  const { source, games, waiting } = useShown();
  if (!source) return null;
  const save = (kind: Kind) => {
    const data = groupData(source.group.name, [...games.values()], waiting, language, new Date());
    saveData(kind, data, t, language === 'he');
    toast(t.download.done);
  };
  const row = (kind: Kind, label: string, note: string) => (
    <button type="button" className={rows.row} onClick={() => save(kind)}>
      <span>
        {label}
        <span className={styles.years}>{note}</span>
      </span>
      <Icon name="save" size={20} />
    </button>
  );
  return (
    <section className={styles.section} aria-labelledby="download">
      <h2 id="download" className="section-label">
        {t.download.title}
      </h2>
      <div className={rows.box}>
        {row('xlsx', t.download.xlsx, t.download.xlsxNote)}
        {row('json', t.download.json, t.download.jsonNote)}
      </div>
    </section>
  );
}
