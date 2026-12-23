import { countryById } from '../../domain/archive';
import { hitsSoFar } from '../../domain/studio';
import { useI18n } from '../../i18n/context';
import { Flag } from '../../ui/Flag';
import { Token } from '../../ui/Token';
import { useCast } from './cast';
import styles from './Wide.module.css';

const FLAGS = 7;

/** Which countries each player placed exactly, out of those already told. */
export function HitsSoFar({ place }: { place: number }) {
  const { t, language } = useI18n();
  const { game, table, name, mark } = useCast();
  const hits = hitsSoFar(table, place);
  return (
    <div className={styles.hits}>
      <h3>{t.studio.hits}</h3>
      <ul>
        {/* In the order of the group: the table's would give the end away. */}
        {game.players
          .filter((p) => hits.has(p.id))
          .map((p) => {
            const found = hits.get(p.id) ?? [];
            return (
              <li key={p.id}>
                <Token mark={mark(p.id)} size="sm" />
                <span>{name(p.id)}</span>
                {!found.length && <small>{t.studio.noHits}</small>}
                {found.slice(0, FLAGS).map((id) => (
                  <span key={id}>
                    <span className="visually-hidden">{countryById.get(id)?.name[language]}</span>
                    <Flag country={countryById.get(id)} size="md" />
                  </span>
                ))}
              </li>
            );
          })}
      </ul>
    </div>
  );
}
