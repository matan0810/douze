import { tieBreaks, type Standing } from '../../domain/scoring';
import { useTieText } from '../../i18n/useTieText';
import styles from './TieNotes.module.css';

interface Props {
  table: readonly Standing[];
  name: (id: string) => string;
  me: string | undefined;
}

/** Why someone level on points stands higher: where it decided the podium, or my own place. */
export function TieNotes({ table, name, me }: Props) {
  const explain = useTieText(name);
  const podium = new Set(table.slice(0, 3).map((s) => s.player));
  const told = tieBreaks(table).filter(
    (b) => podium.has(b.first) || b.first === me || b.second === me,
  );
  return told.map((b) => (
    <p key={b.first} className={styles.tie}>
      {explain(b)}
    </p>
  ));
}
