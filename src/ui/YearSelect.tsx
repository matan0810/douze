import type { FinalView } from '../domain/routes';
import { navigate } from '../hooks/useRoute';
import { useI18n } from '../i18n/context';
import { useShown } from '../state/shown';
import styles from './YearSelect.module.css';

const ALL = 'all';

/** Switches the screen to another year's final, or shows all of them. */
export function YearSelect({ year, view }: { year: number; view: FinalView }) {
  const { t } = useI18n();
  const { years } = useShown();
  return (
    <label className={styles.wrap}>
      <span className="visually-hidden">{t.yearPicker}</span>
      <select
        className={styles.select}
        value={year}
        onChange={(e) => {
          if (e.target.value === ALL) navigate({ name: 'history' });
          else navigate({ name: 'final', year: Number(e.target.value), view });
        }}
      >
        {years.map((y) => (
          <option key={y} value={y}>
            {t.final(y)}
          </option>
        ))}
        <option value={ALL}>{t.nav.history}</option>
      </select>
    </label>
  );
}
