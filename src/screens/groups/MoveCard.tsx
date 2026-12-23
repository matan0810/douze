import { useState } from 'react';
import type { GroupGames } from '../../../shared/groups';
import type { Movable, Offer } from '../../domain/deviceMove';
import { routeHash } from '../../domain/routes';
import { useI18n } from '../../i18n/context';
import { useToast } from '../../ui/toastContext';
import { moveOffer } from './moveOffer';
import styles from './Groups.module.css';

interface Props {
  offer: Offer;
  source: GroupGames;
  manager: boolean;
  /** Set once moved: whose predictions are only on this device still. */
  left: readonly Movable[] | undefined;
  onMoved: (left: Movable[]) => void;
  onKeep: () => void;
  onDelete: () => void;
}

/** One year on this device: who is me in it, the move, and then what becomes of the copy. */
export function MoveCard({ offer, source, manager, left, onMoved, onKeep, onDelete }: Props) {
  const { t, language } = useI18n();
  const toast = useToast();
  const { me, id } = source.group;
  const [who, setWho] = useState(offer.people.find((p) => p.member?.id === me.id)?.id ?? '');
  const [busy, setBusy] = useState(false);
  const { year } = offer;
  const list = (people: readonly Movable[]) => people.map((p) => p.name[language]).join(', ');
  const names = list(offer.people);

  const move = async () => {
    setBusy(true);
    const answer = await moveOffer(offer, source, who || undefined, manager);
    setBusy(false);
    if (!answer.ok) return toast(t.errors[answer.error]);
    if (!answer.count) return toast(t.move.nothing);
    toast(t.move.done);
    onMoved(answer.left);
  };

  return (
    <section className={styles.form} aria-label={t.move.title(year)}>
      <h2 className={styles.moveTitle}>{left ? t.move.movedTitle(year) : t.move.title(year)}</h2>
      {left ? (
        <>
          {left.length > 0 && <p className="note note-warn">{t.move.left(list(left))}</p>}
          <p className={styles.muted}>{t.move.copy}</p>
          <div className={styles.actions}>
            <button type="button" className="btn btn-line" onClick={onKeep}>
              {t.move.keep}
            </button>
            <button
              type="button"
              className="btn btn-quiet"
              onClick={() => {
                if (
                  window.confirm(
                    left.length ? t.move.confirmLose(year, list(left)) : t.move.confirmDelete(year),
                  )
                )
                  onDelete();
              }}
            >
              {t.move.delete}
            </button>
          </div>
        </>
      ) : (
        <>
          <p className={styles.muted}>{manager ? t.move.everyone(names) : t.move.mine(names)}</p>
          {offer.open ? (
            <label className={styles.field}>
              <span>{t.move.who}</span>
              <select className="input" value={who} onChange={(e) => setWho(e.target.value)}>
                <option value="">{t.move.none}</option>
                {offer.people.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name[language]}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <p className={styles.muted}>{t.move.openFirst(year)}</p>
          )}
          <div className={styles.actions}>
            {offer.open ? (
              <button
                type="button"
                className="btn btn-primary"
                disabled={busy || (!manager && !who)}
                onClick={() => void move()}
              >
                {t.move.move}
              </button>
            ) : (
              <a className="btn btn-primary" href={routeHash({ name: 'setup', id, year })}>
                {t.setup.openYear(year)}
              </a>
            )}
            <button type="button" className="btn btn-quiet" onClick={onKeep}>
              {t.move.keep}
            </button>
          </div>
        </>
      )}
    </section>
  );
}
