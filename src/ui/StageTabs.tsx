import { routeHash, semiView, type FinalView } from '../domain/routes';
import { useI18n } from '../i18n/context';
import { StageNav } from './StageNav';

interface Props {
  year: number;
  /** How many semis the year has: with none, the final is the only stage and no tabs show. */
  semis: number;
  /** Whether the year has a season table. */
  season: boolean;
  view: FinalView;
}

/** The stages of a year's game: the final, each semi, and the season that adds them up. */
export function StageTabs({ year, semis, season, view }: Props) {
  const { t } = useI18n();
  if (!semis) return null;
  const link = (to: FinalView, label: string) => ({
    label,
    href: routeHash({ name: 'final', year, view: to }),
    on: to === view,
  });
  return (
    <StageNav
      final={link('table', t.stage.final)}
      others={[
        ...Array.from({ length: semis }, (_, i) => link(semiView(i), t.season.semi(i + 1))),
        ...(season ? [link('season', t.stage.season)] : []),
      ]}
    />
  );
}
