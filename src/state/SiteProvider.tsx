import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { SiteNews } from '../../shared/site';
import { apiOrigin, siteNews } from '../net/api';
import { NO_NEWS, SiteContext } from './site';

/** Coming back to the page after this long, what the admin says is read again. */
const STALE = 5 * 60 * 1000;

/** Reads what the site's admin tells everyone: once when the site opens, and on coming back. */
export function SiteProvider({ children }: { children: ReactNode }) {
  const [news, show] = useState<SiteNews>(NO_NEWS);
  const readAt = useRef(0);

  const read = useCallback(async () => {
    if (!apiOrigin()) return;
    readAt.current = Date.now();
    const answer = await siteNews();
    // Without an answer, what is known stays: the site works without it.
    if (answer.ok) show(answer.value);
  }, []);

  useEffect(() => {
    // The first read starts here and sets its state when the server answers.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void read();
    const back = () => {
      if (document.visibilityState === 'visible' && Date.now() - readAt.current > STALE)
        void read();
    };
    document.addEventListener('visibilitychange', back);
    return () => document.removeEventListener('visibilitychange', back);
  }, [read]);

  const value = useMemo(() => ({ news, read, show }), [news, read]);
  return <SiteContext.Provider value={value}>{children}</SiteContext.Provider>;
}
