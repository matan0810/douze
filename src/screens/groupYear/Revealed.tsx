import type { Member } from '../../../shared/groups';
import type { StageView } from '../../../shared/years';
import { routeHash, semiView, type FinalView } from '../../domain/routes';
import { useI18n } from '../../i18n/context';
import { useShown } from '../../state/shown';
import { Everyone } from './Everyone';

interface Props {
  year: number;
  stage: StageView;
  members: readonly Member[];
  me: string;
}

/** A closed stage: the way to its results once they are in, and everyone's predictions. */
export function Revealed({ year, stage, members, me }: Props) {
  const { t } = useI18n();
  const { waiting } = useShown();
  if (!stage.entries.length) return <p className="empty frame">{t.groupYear.nobody}</p>;
  const link = (view: FinalView, label: string) => (
    <a className="stage-cta" href={routeHash({ name: 'final', year, view })}>
      {label}
    </a>
  );
  const results: FinalView =
    stage.stage === 'final' ? 'table' : semiView(stage.stage === 'semi-1' ? 0 : 1);
  return (
    <>
      {!stage.result ? (
        <p className="note">{t.groupYear.noResult}</p>
      ) : stage.stage === 'final' && year === waiting ? (
        link('reveal', t.reveal.open)
      ) : (
        link(results, t.groupYear.toResults)
      )}
      <Everyone key={stage.stage} stage={stage} members={members} me={me} />
    </>
  );
}
