import { DEVICE_VIEWS, routeHash, type FinalView } from '../domain/routes';
import { navigate } from '../hooks/useRoute';
import { useI18n } from '../i18n/context';
import { useGames } from '../state/context';
import { useShown } from '../state/shown';
import styles from './YearSelect.module.css';

const NEW = 'new';
const ALL = 'all';

/** Switches the screen to another year's final, shows all of them, or starts a new one. */
export function YearSelect({ year, view }: { year: number; view: FinalView }) {
  const { t } = useI18n();
  const device = useGames();
  const shown = useShown();
  const editing = DEVICE_VIEWS.includes(view);
  const { years } = editing ? device : shown;
  return (
    <label className={styles.wrap}>
      <span className="visually-hidden">{t.yearPicker}</span>
      <select
        className={styles.select}
        value={year}
        onChange={(e) => {
          if (e.target.value === NEW) window.location.hash = routeHash({ name: 'new' });
          else if (e.target.value === ALL) navigate({ name: 'history' });
          else navigate({ name: 'final', year: Number(e.target.value), view });
        }}
      >
        {years.map((y) => (
          <option key={y} value={y}>
            {t.final(y)}
          </option>
        ))}
        <option value={ALL}>{t.nav.history}</option>
        {(editing || !shown.source) && <option value={NEW}>{t.newFinalOption}</option>}
      </select>
    </label>
  );
}
