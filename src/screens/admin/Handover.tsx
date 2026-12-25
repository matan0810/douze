import { useState, type FormEvent } from 'react';
import { isAccountCode } from '../../../shared/site';
import { groupInLink } from '../../domain/routes';
import { useI18n } from '../../i18n/context';
import { useAsk } from '../../ui/askContext';
import { adminApi } from '../../net/api';
import list from '../groups/Groups.module.css';
import styles from './Overview.module.css';
import type { Whole } from './useOverview';

/** Gives a group to one of its members, by the group's link and the member's account code. */
export function Handover({ busy, run }: Whole) {
  const { t } = useI18n();
  const ask = useAsk();
  const [link, setLink] = useState('');
  const [typed, setTyped] = useState('');
  const group = groupInLink(link);
  const code = typed.trim().toLowerCase();
  const ready = group !== undefined && isAccountCode(code);

  const give = async (event: FormEvent) => {
    event.preventDefault();
    if (!group) return;
    if (!(await ask({ text: t.site.handoverConfirm, yes: t.site.handover, danger: true }))) return;
    if (!(await run(adminApi.handOver(group, code), t.site.handedOver))) return;
    setLink('');
    setTyped('');
  };

  return (
    <form className={list.form} onSubmit={(e) => void give(e)}>
      <h3 className={styles.sub}>{t.site.handover}</h3>
      <p className={list.muted}>{t.site.handoverHint}</p>
      <label className={list.field}>
        {t.site.groupLink}
        <input
          className="input"
          dir="ltr"
          autoComplete="off"
          value={link}
          onChange={(e) => setLink(e.target.value)}
        />
      </label>
      <label className={list.field}>
        {t.site.memberCode}
        <input
          className="input"
          dir="ltr"
          autoComplete="off"
          placeholder="xxxx-xxxx-xxxx"
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
        />
      </label>
      <div className={list.actions}>
        <button type="submit" className="btn btn-line" disabled={busy || !ready}>
          {t.site.give}
        </button>
      </div>
    </form>
  );
}
