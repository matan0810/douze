import { useEffect, type RefObject } from 'react';

/** What a keyboard and a presenter's remote send to go on; the arrow follows the language. */
const FORWARD = [' ', 'PageDown'];

/**
 * Anywhere on the page, a key does what the scene's one main button does. A control that has
 * the focus keeps its own keys, and a card open over the stage keeps all of them.
 */
export function useNextKey(stage: RefObject<HTMLElement | null>, paused: boolean) {
  useEffect(() => {
    if (paused) return undefined;
    const press = (e: KeyboardEvent) => {
      const arrow = document.documentElement.dir === 'rtl' ? 'ArrowLeft' : 'ArrowRight';
      const own =
        e.target instanceof Element && e.target.closest('button, a, input, select, summary');
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key !== arrow && (own || !FORWARD.includes(e.key))) return;
      const next = stage.current?.querySelector<HTMLButtonElement>('button.stage-cta');
      if (!next) return;
      e.preventDefault();
      next.click();
    };
    window.addEventListener('keydown', press);
    return () => window.removeEventListener('keydown', press);
  }, [stage, paused]);
}
