import { can } from '../../../shared/capabilities';
import type { GroupGames } from '../../../shared/groups';
import { myTurn } from '../../domain/myTurn';
import { routeHash } from '../../domain/routes';
import { useI18n } from '../../i18n/context';
import styles from './GroupHome.module.css';

/** The first card of the home page: what waits for this person now, and the way to it. */
export function TurnCard({ source }: { source: GroupGames }) {
  const { t } = useI18n();
  const turn = myTurn(source, new Date().getFullYear());
  const { me, id } = source.group;
  const manage = routeHash({ name: 'group', id });
  const mine = routeHash({ name: 'mine' });
  const manager = can(me.role, 'settings.write');
  const card = (title: string, text: string, link?: { href: string; label: string }) => (
    <section className={styles.turn}>
      <p className={styles.small}>{t.eurovision(turn.year)}</p>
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
        manager ? { href: manage, label: t.account.manage } : undefined,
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
