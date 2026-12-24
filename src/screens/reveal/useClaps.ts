import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react';
import { CLAPS_AT_ONCE, type Claps } from '../../../shared/claps';
import { api, type Result } from '../../net/api';
import { useRehearsal } from '../../state/rehearsal';
import { useShown } from '../../state/shown';

/** Taps wait this long for the ones after them, and go out together. */
const TOGETHER = 1000;
/** How often the others' claps are asked for, and for how long on a page left open. */
const EVERY = 5000;
const FOR = 3 * 60 * 1000;

/**
 * The applause for whoever is on the stage, from the whole group: one's own at once, the
 * others' as they come (`onMore`). In a rehearsal it stays here. Without the server too: a
 * clap that was not sent is no reason to stop a ceremony with an error.
 */
export function useClaps(year: number, to: readonly string[], onMore: () => void) {
  const { source } = useShown();
  const { on: rehearsing } = useRehearsal();
  const group = rehearsing ? undefined : source?.group.id;
  const people = to.join();
  const [count, setCount] = useState(0);
  const known = useRef(0);
  const waiting = useRef(0);

  const heard = useEffectEvent((answer: Result<Claps>, opening: boolean) => {
    if (!answer.ok) return;
    const claps = answer.value;
    const now = Math.max(...people.split(',').map((id) => claps.get(id) ?? 0)) + waiting.current;
    // An answer that left before the last taps never takes them back.
    if (now <= known.current) return;
    known.current = now;
    setCount(now);
    if (!opening) onMore();
  });

  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const send = useCallback(async () => {
    clearTimeout(timer.current);
    const n = Math.min(waiting.current, CLAPS_AT_ONCE);
    waiting.current -= n;
    return group && n ? api.clap(group, year, { to: people.split(','), n }) : undefined;
  }, [group, year, people]);

  useEffect(() => {
    if (!group) return undefined;
    let here = true;
    const read = async (opening: boolean) => {
      const answer = await api.claps(group, year);
      if (here) heard(answer, opening);
    };
    void read(true);
    const start = Date.now();
    const asking = setInterval(() => {
      if (Date.now() - start > FOR) clearInterval(asking);
      else if (!document.hidden) void read(false);
    }, EVERY);
    return () => {
      here = false;
      clearInterval(asking);
      // The last taps go out even as the next one comes on the stage.
      void send();
    };
  }, [group, year, send]);

  const clap = () => {
    known.current += 1;
    waiting.current += 1;
    setCount(known.current);
    if (waiting.current >= CLAPS_AT_ONCE) void send();
    else {
      clearTimeout(timer.current);
      timer.current = setTimeout(() => void send(), TOGETHER);
    }
  };
  return { count, clap };
}
