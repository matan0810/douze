import type { TieBreak } from '../domain/scoring';
import { useI18n } from './context';

/** Why one of two people level on points stands higher, in words. */
export function useTieText(name: (id: string) => string) {
  const { t } = useI18n();
  return ({ first, second, by, counts: [a, b] }: TieBreak) =>
    t.tie[by](name(first), name(second), a, b);
}
