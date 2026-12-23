import { createContext, useContext } from 'react';
import type { Plan } from '../domain/rehearsal';

export interface Rehearsal {
  /** A made-up group stands in for the real one on the screen now. */
  on: boolean;
  /** Opens the home page of a made-up evening. */
  start: (plan: Omit<Plan, 'seed'>) => void;
}

export const RehearsalContext = createContext<Rehearsal | null>(null);

export function useRehearsal(): Rehearsal {
  const rehearsal = useContext(RehearsalContext);
  if (!rehearsal) throw new Error('useRehearsal outside RehearsalProvider');
  return rehearsal;
}
