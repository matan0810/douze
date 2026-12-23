import type { GroupGames } from '../../../shared/groups';
import { myTurn } from '../../domain/myTurn';
import { comingYear } from '../../domain/yearSetup';
import { routeHash } from '../../domain/routes';
import { useI18n } from '../../i18n/context';
import { useIsAdmin } from '../../state/account';
import styles from './GroupHome.module.css';

/** The first card of the home page: what waits for this person now, and the way to it. */
export function TurnCard({ source }: { source: GroupGames }) {
  const { t } = useI18n();
  const turn = myTurn(source, comingYear(new Date()));
  // A year is the site's admin's to open and to fill, for every group; the rest wait for it.
  const admin = useIsAdmin();
  const setup = routeHash({ name: 'adminYear', year: turn.year });
  const mine = routeHash({ name: 'mine' });
  const card = (title: string, text: string, link?: { href: string; label: string }) => (
    <section className={styles.turn}>
      <p className={styles.small}>
        {t.eurovision(turn.year)}
        {'stage' in turn &&
          turn.stage !== 'final' &&
          ` · ${t.stage.semi(turn.stage === 'semi-1' ? 1 : 2)}`}
      </p>
      <h1 className={styles.title}>{title}</h1>
      <p className={styles.small}>{text}</p>
      {link && (
        <a className="btn btn-primary" href={link.href}>
          {link.label}
        </a>
      )}
    </section>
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
