import { can } from '../../../shared/capabilities';
import type { GroupGames } from '../../../shared/groups';
import { myTurn } from '../../domain/myTurn';
import { comingYear } from '../../domain/yearSetup';
import { routeHash } from '../../domain/routes';
import { useI18n } from '../../i18n/context';
import styles from './GroupHome.module.css';

/** The first card of the home page: what waits for this person now, and the way to it. */
export function TurnCard({ source }: { source: GroupGames }) {
  const { t } = useI18n();
  const turn = myTurn(source, comingYear(new Date()));
  const { me, id } = source.group;
  const setup = routeHash({ name: 'setup', id, year: turn.year });
  const mine = routeHash({ name: 'mine' });
  const manager = can(me.role, 'settings.write');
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
        manager ? t.turn.openIt : t.turn.waitForIt,
        manager ? { href: setup, label: t.setup.openYear(turn.year) } : undefined,
      );
    case 'field':
      return card(
        t.turn.noField,
        manager ? t.turn.setField : t.turn.waitForField,
        manager ? { href: setup, label: t.setup.details } : undefined,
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
