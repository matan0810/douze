import type { CSSProperties } from 'react';
import { countryById } from '../../domain/archive';
import { useI18n } from '../../i18n/context';
import { Flag } from '../../ui/Flag';
import { useCast } from './cast';
import styles from './Wide.module.css';

/** The final's order as it fills up from its foot; the places not told yet stay empty. */
export function CountryBoard({ place }: { place: number }) {
  const { t, language } = useI18n();
  const result = useCast().game.result ?? [];
  return (
    <section className={styles.panel} aria-label={t.studio.countries}>
      <h2>{t.studio.countries}</h2>
      <ol
        className={styles.countries}
        style={{ '--rows': Math.ceil(result.length / 2) } as CSSProperties}
      >
        {result.map((id, i) => {
          const at = i + 1;
          const country = at >= place ? countryById.get(id) : undefined;
          return (
            <li key={id} className={at === place ? styles.now : country ? '' : styles.hidden}>
              <span className="num">{at}</span>
              {country ? <Flag country={country} size="md" /> : <i className={styles.dot} />}
              {country ? (
                <span className={styles.label}>{country.name[language]}</span>
              ) : (
                <span className="visually-hidden">{t.studio.hidden}</span>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
