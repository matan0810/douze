import { useState } from 'react';
import type { GroupView } from '../../../shared/groups';
import { memberName } from '../../domain/groupYear';
import { useI18n } from '../../i18n/context';
import { api } from '../../net/api';
import { useToast } from '../../ui/toastContext';
import styles from './Groups.module.css';

interface Props {
  view: GroupView;
  onChange: (view: GroupView) => void;
}

/** A group on its way to another member: they accept it or not, and until then it can be called off. */
export function OfferCard({ view, onChange }: Props) {
  const { t, language } = useI18n();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const to = view.members.find((m) => m.id === view.offered);
  if (!to) return null;
  const mine = to.id === view.me.id;
  const act = async (run: () => ReturnType<typeof api.dropOffer>, done?: string) => {
    setBusy(true);
    const answer = await run();
    setBusy(false);
    if (!answer.ok) return toast(t.errors[answer.error]);
    onChange(answer.value);
    if (done) toast(done);
  };
  return (
    <section className={`${styles.section} ${styles.invite}`} aria-labelledby="offer">
      <h2 id="offer" className="section-label">
        {mine ? t.offer.toMe : t.offer.waits(memberName(to, language))}
      </h2>
      <p className={styles.muted}>{mine ? t.offer.toMeHint : t.offer.waitsHint}</p>
      <div className={styles.actions}>
        {mine && (
          <button
            type="button"
            className="btn btn-primary"
            disabled={busy}
            onClick={() => void act(() => api.acceptGroup(view.id), t.offer.accepted)}
          >
            {t.offer.accept}
          </button>
        )}
        <button
          type="button"
          className="btn btn-line"
          disabled={busy}
          onClick={() => void act(() => api.dropOffer(view.id))}
        >
          {mine ? t.offer.decline : t.offer.cancel}
        </button>
      </div>
    </section>
  );
}
