import { useState } from 'react';
import type { Member } from '../../../shared/groups';
import { isFinalEntry, type StageView } from '../../../shared/years';
import { countryById, countryName } from '../../domain/archive';
import { memberName } from '../../domain/groupYear';
import { UNKNOWN } from '../../domain/marks';
import { useI18n } from '../../i18n/context';
import { useMarks } from '../../state/useMarks';
import { Flag } from '../../ui/Flag';
import { PeopleRow } from '../../ui/PeopleRow';
import card from '../results/PlayerCard.module.css';
import styles from './GroupYear.module.css';

interface Props {
  stage: StageView;
  members: readonly Member[];
  me: string;
}

/** Everyone's predictions of a closed stage, one person at a time: the final in order, a semi's
 * ten and the eleventh. */
export function Everyone({ stage, members, me }: Props) {
  const { t, language } = useI18n();
  const marks = useMarks();
  const [chosen, setChosen] = useState<string>();
  const { entries } = stage;
  const found = entries.find((e) => e.member === (chosen ?? me)) ?? entries[0];
  if (!found) return null;
  const names = new Map(members.map((m) => [m.id, memberName(m, language)]));
  const { entry } = found;
  const flag = (id: string, place?: number, note?: string) => (
    <li key={id}>
      {place && (
        <span className="num" aria-hidden="true">
          {place}
        </span>
      )}
      <Flag country={countryById.get(id)} size="xxl" />
      <span className={card.country}>{countryName(id, language)}</span>
      {note && <span className={styles.note}>{note}</span>}
    </li>
  );
  return (
    <section aria-labelledby="everyone">
      <h2 id="everyone" className="section-label">
        {t.groupYear.everyone}
      </h2>
      <PeopleRow
        label={t.groupYear.whose}
        people={entries.map(({ member }) => ({
          id: member,
          name: names.get(member) ?? '—',
          mark: marks.get(member) ?? UNKNOWN,
        }))}
        chosen={found.member}
        onChoose={setChosen}
      />
      <ol className={`${card.top} ${styles.order}`}>
        {isFinalEntry(entry)
          ? entry.order.map((id, i) =>
              flag(id, i + 1, id === entry.joker ? t.groupYear.joker : undefined),
            )
          : [
              ...entry.picks.map((id) => flag(id)),
              ...(entry.reserve ? [flag(entry.reserve, undefined, t.groupYear.reserve)] : []),
            ]}
      </ol>
    </section>
  );
}
