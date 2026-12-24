import { countryById } from '../../domain/archive';
import { useI18n } from '../../i18n/context';
import { Flag } from '../../ui/Flag';
import styles from './Admin.module.css';

interface Props {
  title: string;
  countries: readonly string[];
  /** Opens the chooser; without it the stage has closed and its countries stay. */
  onEdit?: (() => void) | undefined;
  /** Why there is nothing to choose yet; it stands in place of the way to change them. */
  waits?: string | undefined;
  /** Said under the title. */
  hint?: string | undefined;
}

/** One stage's countries, as flags with names, and the way to change them. */
export function FieldSection({ title, countries, onEdit, waits, hint }: Props) {
  const { t, language } = useI18n();
  return (
    <section className={styles.section}>
      <div className={styles.head}>
        <h2 className="section-label">
          {title} <span className="num">({countries.length})</span>
        </h2>
        {waits ? null : onEdit ? (
          <button type="button" className="btn btn-line" onClick={onEdit}>
            {countries.length ? t.edit : t.admin.choose}
          </button>
        ) : (
          <span className={styles.none}>{t.admin.stageClosed}</span>
        )}
      </div>
      {hint && <p className={styles.none}>{hint}</p>}
      {countries.length === 0 ? (
        <p className={styles.none}>{waits ?? t.admin.noCountries}</p>
      ) : (
        <ul className={styles.flags}>
          {countries.map((id) => (
            <li key={id} className={styles.country}>
              <Flag country={countryById.get(id)} size="sm" />
              {countryById.get(id)?.name[language] ?? id}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
