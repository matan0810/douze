import type { GroupGames } from '../../../shared/groups';
import { myTurn } from '../../domain/myTurn';
import { comingYear } from '../../domain/yearSetup';
import { routeHash } from '../../domain/routes';
import { useI18n } from '../../i18n/context';
import { useIsAdmin } from '../../state/account';
import { useShown } from '../../state/shown';
import { Countdown } from './Countdown';
import styles from './GroupHome.module.css';

/** At the foot of the stage: what waits for this person now, and the way to it. */
export function TurnCard({ source }: { source: GroupGames }) {
  const { t } = useI18n();
  const turn = myTurn(source, comingYear(new Date()));
  // A year is the site's admin's to open and to fill, for every group; the rest wait for it.
  const admin = useIsAdmin();
  const { waiting } = useShown();
  const setup = routeHash({ name: 'adminYear', year: turn.year });
  const mine = routeHash({ name: 'mine' });
  const card = (
    title: string,
    text: string,
    link?: { href: string; label: string },
    year: number = turn.year,
  ) => (
    <section className={styles.turn}>
      {link && (
        <a className={`stage-cta ${styles.go}`} href={link.href}>
          {link.label}
        </a>
      )}
      <div className={styles.words}>
        <Countdown />
        <h2 className={styles.title}>{title}</h2>
        <p className={styles.small}>
          {t.eurovision(year)}
          {'stage' in turn &&
            turn.stage !== 'final' &&
            ` · ${t.stage.semi(turn.stage === 'semi-1' ? 1 : 2)}`}
          {' · '}
          {text}
        </p>
      </div>
    </section>
  );
  if (waiting !== undefined)
    return card(
      t.invite.title,
      t.invite.short,
      { href: routeHash({ name: 'final', year: waiting, view: 'reveal' }), label: t.reveal.open },
      waiting,
    );
  switch (turn.kind) {
    case 'next':
      return card(
        t.turn.notOpen,
        admin ? t.turn.openIt : t.turn.waitForIt,
        admin ? { href: setup, label: t.admin.prepare(turn.year) } : undefined,
      );
    case 'field':
      return card(
        t.turn.noField,
        admin ? t.turn.setField : t.turn.waitForField,
        admin ? { href: setup, label: t.admin.details } : undefined,
      );
    case 'closed':
      return card(t.turn.closed, t.turn.closedText, { href: mine, label: t.turn.everyone });
    case 'predict':
      return card(
        turn.placed === 0
          ? t.turn.empty
          : turn.placed < turn.of
            ? t.turn.partial(turn.placed, turn.of)
            : t.turn.ready,
        t.turn.untilResults,
        { href: mine, label: t.turn.toMine },
      );
  }
}
