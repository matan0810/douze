import { useState } from 'react';
import { can } from '../../../shared/capabilities';
import type { GroupView } from '../../../shared/groups';
import { archive } from '../../domain/archive';
import { memberName } from '../../domain/groupYear';
import { groupPieces } from '../../domain/pieces';
import { useI18n } from '../../i18n/context';
import { Token } from '../../ui/Token';
import { AddMember } from './AddMember';
import styles from './Groups.module.css';
import { MemberActions } from './MemberActions';
import { mayDrop, mayManage, mayPart } from './memberRules';

interface Props {
  view: GroupView;
  onChange: (view: GroupView) => void;
}

/** Who plays in the group: their role, who has still to join, and what may be done to each. */
export function MemberList({ view, onChange }: Props) {
  const { t, language } = useI18n();
  const [open, setOpen] = useState<string | null>(null);
  const pieces = groupPieces(view.members, archive.players);
  const member = view.members.find((m) => m.id === open);

  return (
    <section className={styles.section} aria-labelledby="members">
      <h2 id="members" className="section-label">
        {t.group.members}
      </h2>
      <ul className={styles.list}>
        {view.members.map((m) => {
          const name = memberName(m, language);
          return (
            <li key={m.id} className={styles.card}>
              <Token name={name} piece={pieces.get(m.id) ?? 'violet'} />
              <span className={styles.name}>
                {name}
                <span className={styles.years}>
                  {m.unused
                    ? t.manage.added
                    : m.waiting
                      ? t.manage.waiting
                      : m.id === view.me.id
                        ? t.group.me
                        : t.manage.in}
                </span>
              </span>
              {!m.waiting && (
                <span className={`${styles.badge} ${m.role === 'member' ? '' : styles.owner}`}>
                  {t.group.role[m.role]}
                </span>
              )}
              {(mayManage(view, m) || mayPart(view, m) || mayDrop(view, m)) && (
                <button
                  type="button"
                  className={`btn btn-quiet ${styles.more}`}
                  aria-label={t.manage.actions(name)}
                  onClick={() => setOpen(m.id)}
                >
                  ⋯
                </button>
              )}
            </li>
          );
        })}
      </ul>
      {can(view.me.role, 'member.add') && <AddMember view={view} onChange={onChange} />}
      {member && (
        <MemberActions
          view={view}
          member={member}
          onChange={onChange}
          onClose={() => setOpen(null)}
        />
      )}
    </section>
  );
}
