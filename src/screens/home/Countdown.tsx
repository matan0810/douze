import { nextFinal, today } from '../../domain/countdown';
import { useI18n } from '../../i18n/context';
import { useShown } from '../../state/shown';

/** The days left to the next final whose date is known. */
export function Countdown() {
  const { t } = useI18n();
  const { games } = useShown();
  const next = nextFinal(games.values(), today());
  if (!next) return null;
  return (
    <span className="stage-chip num">
      {next.days > 1
        ? t.home.countdown(next.days, next.year)
        : next.days === 1
          ? t.home.countdownOne(next.year)
          : t.home.countdownTonight(next.year)}
    </span>
  );
}
