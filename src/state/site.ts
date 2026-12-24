import { createContext, useContext, useEffect } from 'react';
import type { SiteNews } from '../../shared/site';

/** What the site's admin tells everyone right now (`shared/site.ts`), as last read. */
export interface Site {
  news: SiteNews;
  /** Asks the server again. */
  read: () => Promise<void>;
  /** What the admin just changed from here, without asking again. */
  show: (news: SiteNews) => void;
}

export const NO_NEWS: SiteNews = { message: null, song: null };

export const SiteContext = createContext<Site>({
  news: NO_NEWS,
  read: async () => undefined,
  show: () => undefined,
});

export function useSite(): Site {
  return useContext(SiteContext);
}

/**
 * How often planning mode asks what is on stage: a song takes three minutes, and every phone
 * asking counts against the server's free requests of the day (DESIGN.md, "On stage now").
 */
const WITH_SONG = 30_000;
const WITHOUT = 120_000;

/** The song on stage in a year's final, kept fresh while the page is looked at. */
export function useSongOnStage(year: number, following: boolean): string | undefined {
  const { news, read } = useSite();
  const every = news.song ? WITH_SONG : WITHOUT;
  useEffect(() => {
    if (!following) return;
    const ask = () => {
      if (document.visibilityState === 'visible') void read();
    };
    const timer = setInterval(ask, every);
    document.addEventListener('visibilitychange', ask);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', ask);
    };
  }, [following, every, read]);
  return following && news.song?.year === year ? news.song.country : undefined;
}
