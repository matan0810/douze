import { createContext, useContext } from 'react';
import type { Plan, Step } from '../domain/rehearsal';
import { MEMORY } from '../hooks/storage';
import { api } from '../net/api';

/** What the prediction screens ask the server; a rehearsal answers in its place, from memory. */
export type Server = Pick<typeof api, 'readGroup' | 'readYear' | 'saveEntry'>;

export interface Rehearsal {
  /** A made-up group stands in for the real one on the screen now. */
  on: boolean;
  /** Where in its year it is, and the way to the next moment; none once it is over. */
  step: Step;
  next: () => void;
  server: Server;
  /** Opens a made-up year, from its first predictions or right before the ceremony. */
  start: (plan: Omit<Plan, 'seed'>, from: 'start' | 'ceremony') => void;
}

export const RehearsalContext = createContext<Rehearsal | null>(null);

export function useRehearsal(): Rehearsal {
  const rehearsal = useContext(RehearsalContext);
  if (!rehearsal) throw new Error('useRehearsal outside RehearsalProvider');
  return rehearsal;
}

/** The key something is kept under on this device; in a rehearsal, in memory alone. */
export function useKept(): (key: string) => string {
  const { on } = useRehearsal();
  return (key) => (on ? `${MEMORY}${key}` : key);
}
