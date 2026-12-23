import { useState } from 'react';
import { can } from '../../../shared/capabilities';
import type { GroupGames } from '../../../shared/groups';
import { offers, type Movable, type Offer } from '../../domain/deviceMove';
import { useGames } from '../../state/context';
import { isKept, keep } from '../../state/kept';
import { MoveCard } from './MoveCard';
import styles from './Groups.module.css';

interface Props {
  source: GroupGames;
  /** On the group's page: what the person chose to keep on the device is offered there still. */
  all?: boolean;
}

/** Predictions this device holds and the group lacks, each year offered for a move into it. */
export function DeviceGames({ source, all = false }: Props) {
  const { games, edited, reset } = useGames();
  const { id, me } = source.group;
  // Once moved, a year is no longer lacking: its card stays for the question of the copy.
  const [moved, setMoved] = useState<{ offer: Offer; left: Movable[] }[]>([]);
  const [hidden, setHidden] = useState<number[]>([]);
  const manager = can(me.role, 'settings.write');
  const found = offers(
    [...games.values()].filter((g) => edited(g.year)),
    source,
  ).filter(
    (o) =>
      // Only a manager can open a year, so only they are told of one that waits for it.
      (o.open || manager) &&
      (all || !isKept(id, o.year)) &&
      !moved.some((m) => m.offer.year === o.year),
  );
  const shown = [...moved.map((m) => m.offer), ...found].filter((o) => !hidden.includes(o.year));
  if (!shown.length) return null;
  const leave = (year: number) => {
    keep(id, year);
    setHidden((years) => [...years, year]);
  };
  return (
    <div className={styles.section}>
      {shown.map((offer) => (
        <MoveCard
          key={offer.year}
          offer={offer}
          source={source}
          manager={manager}
          left={moved.find((m) => m.offer === offer)?.left}
          onMoved={(left) => {
            keep(id, offer.year);
            setMoved((list) => [...list, { offer, left }]);
          }}
          onKeep={() => leave(offer.year)}
          onDelete={() => {
            reset(offer.year);
            leave(offer.year);
          }}
        />
      ))}
    </div>
  );
}
