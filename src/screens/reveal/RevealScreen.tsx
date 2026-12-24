import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import { scenes, told, TOP } from '../../domain/ceremony';
import { UNKNOWN } from '../../domain/marks';
import { praises } from '../../domain/praise';
import { gameStandings } from '../../domain/stats';
import { useMedia } from '../../hooks/useMedia';
import { useI18n } from '../../i18n/context';
import { StageBall } from '../../stage/StageBall';
import { useShown, useShownGame } from '../../state/shown';
import { useMarks } from '../../state/useMarks';
import { PlayerCard } from '../results/PlayerCard';
import { Actions } from './Actions';
import { Believers } from './Believers';
import { CastContext, type Cast } from './cast';
import { CountryBoard } from './CountryBoard';
import { FullScreenButton } from './FullScreenButton';
import { LiveTable } from './LiveTable';
import styles from './Reveal.module.css';
import { SceneView } from './SceneView';
import { showOf, useSceneLight } from './sceneLight';
import { WIDE } from './sizes';
import { useNextKey } from './useNextKey';
import layout from './Wide.module.css';

/**
 * The reveal ceremony (DESIGN.md, section 4): the countries from the last to the first, each
 * taking the players higher, and then the players themselves, up to the champion.
 */
export function RevealScreen({ year }: { year: number }) {
  const { t, language } = useI18n();
  const game = useShownGame(year);
  const { source, onWatched } = useShown();
  const me = source?.group.me.id;
  const marks = useMarks();
  const [at, setAt] = useState(0);
  const [card, setCard] = useState<string>();

  const cast = useMemo((): Cast | undefined => {
    if (!game) return undefined;
    const names = new Map(game.players.map((p) => [p.id, p.name[language]]));
    const praise = praises(game);
    return {
      game,
      table: gameStandings(game),
      me,
      name: (id) => names.get(id) ?? id,
      mark: (id) => marks.get(id) ?? UNKNOWN,
      praise: (id) => praise.get(id) ?? [],
      open: setCard,
    };
  }, [game, me, marks, language]);
  const list = useMemo(
    () =>
      cast
        ? scenes(
            cast.table,
            cast.game.result?.length ?? 0,
            cast.game.players.map((p) => p.id),
          )
        : [],
    [cast],
  );
  const scene = list[at];
  useSceneLight(scene, list[at + 1], cast);

  // Once the champion is on the stage there is nothing left to keep from this device.
  const over = scene?.kind === 'person' && scene.rank === 1;
  const watched = useEffectEvent(() => onWatched(year));
  useEffect(() => {
    if (over) watched();
  }, [over]);

  const wide = useMedia(WIDE);
  const stage = useRef<HTMLDivElement>(null);
  useNextKey(stage, card !== undefined);

  if (!cast) return null;
  if (!scene)
    return (
      <div className={`${styles.screen} ${styles.none}`}>
        <StageBall show={{ kind: 'brand' }} className={styles.introBall} />
        <h1 className="stage-title">{t.reveal.open}</h1>
        <p>{t.reveal.noResult}</p>
      </div>
    );

  // The countries have a studio around them on a wide screen; a person has all of it.
  const place = scene.kind === 'country' ? scene.place : scene.kind === 'winner' ? 1 : 0;
  // The last ones left are the stage themselves: no other ball hangs over them.
  const duel = scene.kind === 'drum' && scene.players.length > 1;
  const studio = wide && place > 0;
  const shape = wide ? `${studio ? layout.studio : layout.hall} ${layout[scene.kind] ?? ''}` : '';
  return (
    <CastContext value={cast}>
      <div className={layout.around}>
        <div ref={stage} className={shape}>
          {studio && <CountryBoard place={place} />}
          <div className={styles.screen}>
            {!duel && (
              <div key={scene.kind} className={styles.face}>
                <StageBall show={showOf(scene, cast)} className={styles[`${scene.kind}Ball`]} />
                {scene.kind === 'country' && (
                  <span className={`${styles.place} num`} aria-hidden="true">
                    {scene.place}
                  </span>
                )}
              </div>
            )}
            <SceneView scene={scene} />
            <Actions
              scene={scene}
              next={list[at + 1]}
              paused={card !== undefined}
              onNext={() => setAt(at + 1)}
              onSkip={() =>
                setAt(
                  list.findIndex((s) =>
                    place > TOP ? s.kind === 'country' && s.place === TOP : s.kind === 'winner',
                  ),
                )
              }
              onAgain={() => setAt(0)}
            />
          </div>
          {studio && (place === 1 ? <Believers /> : <LiveTable place={place} />)}
        </div>
        {wide && <FullScreenButton />}
      </div>
      <PlayerCard
        game={cast.game}
        player={card}
        secret={!told(scene)}
        onClose={() => setCard(undefined)}
      />
    </CastContext>
  );
}
