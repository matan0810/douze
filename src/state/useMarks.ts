import { useMemo } from 'react';
import { archive } from '../domain/archive';
import { memberName } from '../domain/groupYear';
import { marksOf, type Mark } from '../domain/marks';
import { groupPieces } from '../domain/pieces';
import { useI18n } from '../i18n/context';
import { useShown } from './shown';

/**
 * The mark of everyone in the group on show, by member id, by their name in the page's
 * language: the same on every screen.
 */
export function useMarks(): ReadonlyMap<string, Mark> {
  const { language } = useI18n();
  const members = useShown().source?.group.members;
  return useMemo(() => {
    if (!members) return new Map();
    const pieces = groupPieces(members, archive.players);
    return marksOf(
      members.map((m) => ({
        id: m.id,
        name: memberName(m, language),
        piece: pieces.get(m.id) ?? 'violet',
      })),
    );
  }, [members, language]);
}
