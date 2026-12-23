import { useEffect } from 'react';
import { countryById } from '../../domain/archive';
import type { Scene } from '../../domain/ceremony';
import { fromHex, WHITE } from '../../stage/colour';
import { useStage } from '../../stage/context';
import { pieceRgb, prepare, type Show } from '../../stage/look';
import { GOLD } from '../../stage/Stage';
import type { Cast } from './cast';

/** What the ball is in a scene: the country told, or the person whose moment it is. */
export function showOf(scene: Scene, cast: Cast): Show {
  const flag = (place: number): Show => {
    const country = countryById.get(cast.game.result?.[place - 1] ?? '');
    return country ? { kind: 'flag', code: country.code } : { kind: 'brand' };
  };
  if (scene.kind === 'country') return flag(scene.place);
  if (scene.kind === 'winner') return flag(1);
  const [player, another] = scene.kind === 'person' ? scene.players : [];
  // People level on a place share the ball: it is nobody's alone.
  if (player && !another) return { kind: 'player', mark: cast.mark(player) };
  return { kind: 'brand' };
}

/** The light of a scene: dark before the champion, a flash and confetti for them. */
export function useSceneLight(scene: Scene | undefined, next: Scene | undefined, cast?: Cast) {
  const stage = useStage();
  const champion = cast?.table[0]?.player;
  const festive = scene?.kind === 'all' || (scene?.kind === 'person' && scene.rank === 1);
  const dark = scene?.kind === 'drum';

  useEffect(() => {
    if (!dark) return undefined;
    stage.dim(0.1);
    return () => stage.dim(undefined);
  }, [stage, dark]);

  useEffect(() => {
    if (!festive || !champion || !cast) return undefined;
    stage.celebrate([GOLD, WHITE, pieceRgb(cast.mark(champion).piece), fromHex('#ffb84d')]);
    return () => stage.celebrate([]);
  }, [stage, festive, champion, cast]);

  useEffect(() => {
    if (scene?.kind !== 'person' || scene.rank !== 1) return undefined;
    stage.flash();
    const timer = setTimeout(() => stage.cheer(70), 80);
    return () => clearTimeout(timer);
  }, [stage, scene]);

  // The next picture is ready before its turn: the last countries pass quickly.
  useEffect(() => {
    if (next && cast) prepare(showOf(next, cast));
  }, [next, cast]);
}
