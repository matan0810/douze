import { countryById, countryName } from '../../domain/archive';
import type { Mark } from '../../domain/marks';
import { believers, type Semi } from '../../domain/semis';
import { useI18n } from '../../i18n/context';
import { Flag } from '../../ui/Flag';
import { Token } from '../../ui/Token';
import styles from './SemiCountries.module.css';

interface Props {
  semi: Semi;
  me: string | undefined;
  names: ReadonlyMap<string, string>;
  mark: (id: string) => Mark;
}

/** As many people as stand beside a country on a phone; a number says the rest. */
const BESIDE = 4;

/** The countries of a semi, those that qualified first, and who had said so of each. */
export function SemiCountries({ semi, me, names, mark }: Props) {
  const { t, language } = useI18n();
  const all = believers(semi);
  const row = ({ country, players, eleventh }: (typeof all)[number]) => {
    // Mine first: in a large group only a few are drawn.
    const sorted = [...players].sort((a, b) => Number(b === me) - Number(a === me));
    const shown = sorted.length > BESIDE ? sorted.slice(0, BESIDE - 1) : sorted;
    return (
      <li key={country}>
        <Flag country={countryById.get(country)} size="xl" />
        <strong>{countryName(country, language)}</strong>
        <span className={styles.who}>
          {shown.map((id) => (
            <span key={id} className={styles.person}>
              <Token mark={mark(id)} size="sm" />
              {eleventh.includes(id) && (
                <span className={`${styles.eleventh} stage-hit`} aria-hidden="true">
                  11
                </span>
              )}
            </span>
          ))}
          {sorted.length > shown.length && (
            <span className="num" aria-hidden="true">
              +{sorted.length - shown.length}
            </span>
          )}
          <span className="visually-hidden">
            {sorted
              .map((id) => {
                const name = names.get(id) ?? id;
                return eleventh.includes(id) ? `${name} (${t.semi.reserve})` : name;
              })
              .join(', ')}
          </span>
        </span>
      </li>
    );
  };
  const part = (id: string, title: string, rows: typeof all, hint?: string, className?: string) =>
    rows.length > 0 && (
      <section aria-labelledby={id} className={className}>
        <h2 id={id} className="section-label">
          {title}
        </h2>
        {hint && <p className={styles.hint}>{hint}</p>}
        <ul className={styles.list}>{rows.map(row)}</ul>
      </section>
    );
  return (
    <>
      {semi.qualifiers ? (
        <>
          {part(
            'in',
            t.semi.qualifiers,
            all.filter((c) => c.qualified),
            t.semi.boardHint,
          )}
          {part(
            'out',
            t.semi.stayed,
            all.filter((c) => !c.qualified),
            undefined,
            styles.out,
          )}
        </>
      ) : (
        part('field', t.semi.field, all, t.semi.boardHint)
      )}
    </>
  );
}
