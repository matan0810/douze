import type { OfficialYear } from '../../../shared/official';
import { countryById } from '../../domain/archive';
import { changesOf, closesNow, formOf, missing, type Change } from '../../domain/yearSetup';
import { useI18n } from '../../i18n/context';
import { useAsk } from '../../ui/askContext';
import { useToast } from '../../ui/toastContext';
import { useStageName } from './useStageName';
import styles from './Admin.module.css';

interface Props {
  found: OfficialYear;
  groups: number;
  busy: boolean;
  /** The form holds changes not saved in the draft yet: they would not be published. */
  unsaved: boolean;
  onPublish: () => void;
  onDiscard: () => void;
}

/** A saved draft: what publishing it changes in every group, and the two ways on. */
export function ReviewDraft({ found, groups, busy, unsaved, onPublish, onDiscard }: Props) {
  const { t, language } = useI18n();
  const ask = useAsk();
  const toast = useToast();
  const stageName = useStageName();
  const names = (ids: readonly string[]) =>
    ids.map((id) => countryById.get(id)?.name[language] ?? id).join(', ');
  const day = (date: string) =>
    new Intl.DateTimeFormat(language === 'he' ? 'he-IL' : 'en-GB', {
      dateStyle: 'long',
      timeZone: 'UTC',
    }).format(new Date(`${date}T00:00:00Z`));
  const line = (change: Change): string => {
    switch (change.kind) {
      case 'date':
        return change.date ? t.admin.change.date(day(change.date)) : t.admin.change.noDate;
      case 'host':
        return change.country
          ? t.admin.change.host(names([change.country]))
          : t.admin.change.noHost;
      case 'order':
        return t.admin.change.order;
      case 'countries':
        if (change.first) return t.admin.change.countries(change.added.length);
        return [
          `${t.settings.countries}:`,
          change.added.length ? t.admin.change.added(names(change.added)) : '',
          change.removed.length ? t.admin.change.removed(names(change.removed)) : '',
        ]
          .filter(Boolean)
          .join(' ');
      case 'opens':
        return t.admin.change.opens(stageName(change.stage), change.countries.length);
      case 'removes':
        return t.admin.change.removes(stageName(change.stage));
      case 'fields':
        return [
          `${stageName(change.stage)}:`,
          change.added.length ? t.admin.change.added(names(change.added)) : '',
          change.removed.length ? t.admin.change.removed(names(change.removed)) : '',
        ]
          .filter(Boolean)
          .join(' ');
    }
  };
  const changes = changesOf(found.published, found.draft);

  const publish = async () => {
    const lacking = missing(formOf(found.year, found), found.published);
    if (lacking) return toast(t.admin.missing[lacking]);
    const yes = t.admin.publish(groups);
    if (
      closesNow(found, Date.now()) &&
      !(await ask({ text: t.admin.confirmPast, yes, danger: true }))
    )
      return;
    if (await ask({ text: t.admin.publishConfirm(found.year, groups), yes })) onPublish();
  };

  return (
    <section className={styles.review} aria-labelledby="review">
      <h2 id="review" className="section-label">
        {t.admin.draft}
      </h2>
      <p>{found.published ? t.admin.draftHint : t.admin.firstDraftHint}</p>
      {changes.length > 0 ? (
        <ul className={styles.changes}>
          {changes.map((change) => {
            const text = line(change);
            return <li key={text}>{text}</li>;
          })}
        </ul>
      ) : (
        <p className={styles.none}>{t.admin.noChanges}</p>
      )}
      {unsaved && <p className="note note-warn">{t.admin.unsaved}</p>}
      <div className={styles.actions}>
        <button
          type="button"
          className="btn btn-primary"
          disabled={busy || unsaved}
          onClick={() => void publish()}
        >
          {t.admin.publish(groups)}
        </button>
        <button
          type="button"
          className="btn btn-quiet"
          disabled={busy}
          onClick={async () => {
            if (await ask({ text: t.admin.discardConfirm, yes: t.admin.discard, danger: true }))
              onDiscard();
          }}
        >
          {t.admin.discard}
        </button>
      </div>
    </section>
  );
}
