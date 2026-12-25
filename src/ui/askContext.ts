import { createContext, useContext } from 'react';

export interface Question {
  text: string;
  /** What the button that goes on says: the act itself, never just "OK". */
  yes: string;
  /** It cannot be undone, or others see it at once: a red button. */
  danger?: boolean;
  /** To be typed before going on, for what is lost for good. */
  word?: string;
}

export type Ask = (question: Question) => Promise<boolean>;

export const AskContext = createContext<Ask>(() => Promise.resolve(false));

/** Asks before an act, in a window of the site's own; false when it is closed or refused. */
export const useAsk = () => useContext(AskContext);
