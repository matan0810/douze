import type { Mark } from '../domain/marks';
import { pieceColour } from './pieceColour';
import styles from './PeopleRow.module.css';
import { Token } from './Token';

interface Props {
  label: string;
  people: readonly { id: string; name: string; mark: Mark }[];
  chosen: string | undefined;
  onChoose: (id: string) => void;
}

/** Everyone in a row that scrolls, one of them chosen: whatever follows is about them. */
export function PeopleRow({ label, people, chosen, onChoose }: Props) {
  return (
    <ul className={styles.row} aria-label={label}>
      {people.map(({ id, name, mark }) => (
        <li key={id}>
          <button
            type="button"
            className={id === chosen ? `${styles.person} ${styles.on}` : styles.person}
            style={pieceColour(mark.piece)}
            aria-pressed={id === chosen}
            onClick={() => onChoose(id)}
          >
            <Token mark={mark} />
            <span className={styles.name}>{name}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
