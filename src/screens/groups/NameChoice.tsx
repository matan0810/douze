import { useState, type FormEvent } from 'react';
import { parseName, type Preview } from '../../../shared/groups';
import { archive } from '../../domain/archive';
import { memberPieces } from '../../domain/pieces';
import { useI18n } from '../../i18n/context';
import { useAsk } from '../../ui/askContext';
import { Icon } from '../../ui/Icon';
import { pieceColour } from '../../ui/pieceColour';
import { Token } from '../../ui/Token';
import styles from './Groups.module.css';

interface Props {
  members: Preview['members'];
  busy: boolean;
  /** `claim`: the name is already in the group and is this person's. */
  onChoose: (name: string, claim: boolean) => void;
}

/** "Who are you?": the group's names that wait for their person, or a new one. */
export function NameChoice({ members, busy, onChoose }: Props) {
  const { t, language } = useI18n();
  const ask = useAsk();
  const free = members.filter((m) => !m.held);
  const pieces = memberPieces(
    members.map((m) => m.name),
    archive.players,
  );
  // With no name waiting there is nothing to tap: the new name is asked at once.
  const [fresh, setFresh] = useState(free.length === 0);
  const [name, setName] = useState('');
  const list = (years: number[]) => new Intl.ListFormat(language).format(years.map(String));

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const wanted = parseName(name);
    if (wanted) onChoose(wanted, false);
  };

  return (
    <div className={styles.list}>
      {free.map((m) => {
        const piece = pieces.get(m.name) ?? 'pink';
        return (
          <button
            key={m.name}
            type="button"
            className={`${styles.card} ${styles.person}`}
            style={pieceColour(piece)}
            disabled={busy}
            onClick={async () => {
              if (await ask({ text: t.join.claimConfirm(m.name), yes: t.join.claimYes }))
                onChoose(m.name, true);
            }}
          >
            <Token name={m.name} piece={piece} />
            <span className={styles.name}>
              {m.name}
              {m.years.length > 0 && (
                <span className={styles.years}>{t.join.years(list(m.years))}</span>
              )}
            </span>
          </button>
        );
      })}
      {fresh ? (
        <form className={styles.form} onSubmit={submit}>
          <label className={styles.field}>
            <span>{t.join.name}</span>
            <input
              className="input"
              value={name}
              maxLength={40}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <button type="submit" className="btn btn-primary" disabled={!parseName(name) || busy}>
            {t.join.button}
          </button>
        </form>
      ) : (
        <button
          type="button"
          className={`${styles.card} ${styles.fresh}`}
          onClick={() => setFresh(true)}
        >
          <Icon name="plus" size={22} />
          <span className={styles.name}>{t.join.fresh}</span>
        </button>
      )}
    </div>
  );
}
