import { useEffect, useSyncExternalStore } from 'react';

const subscribe = (changed: () => void) => {
  document.addEventListener('fullscreenchange', changed);
  return () => document.removeEventListener('fullscreenchange', changed);
};

/**
 * The whole page on the whole screen: the stage is drawn behind every page, so no single
 * element will do. `toggle` is undefined where the browser has no full screen (an iPhone).
 */
export function useFullScreen(): { on: boolean; toggle: (() => void) | undefined } {
  const on = useSyncExternalStore(subscribe, () => document.fullscreenElement !== null);
  // Leaving the page that asked for it gives the bar and the footer back.
  useEffect(
    () => () => {
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
    },
    [],
  );
  const toggle = () => {
    // A refusal (a policy, a gesture too old) leaves the page as it is.
    const done = on ? document.exitFullscreen() : document.documentElement.requestFullscreen();
    void done.catch(() => undefined);
  };
  return { on, toggle: document.fullscreenEnabled ? toggle : undefined };
}
