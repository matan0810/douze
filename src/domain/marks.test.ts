import { describe, expect, it } from 'vitest';
import { LIMITS } from '../../shared/config';
import { marksOf } from './marks';
import { freePiece, PIECES } from '../../shared/pieces';

const people = (names: string[]) => {
  const pieces: (typeof PIECES)[number][] = [];
  return names.map((name, i) => {
    const piece = freePiece(pieces);
    pieces.push(piece);
    return { id: `m${i}`, name, piece };
  });
};

describe('marks', () => {
  it('are an initial and a colour in a small group', () => {
    const marks = marksOf(people(['מתן', 'עדי', 'אורי']));
    expect([...marks.values()]).toEqual([
      { initial: 'מ', piece: 'pink' },
      { initial: 'ע', piece: 'cyan' },
      { initial: 'א', piece: 'violet' },
    ]);
  });

  it('write two letters for people who share an initial', () => {
    const marks = marksOf(people(['Dana', 'dan h', 'Noa', 'א']));
    expect([...marks.values()].map((m) => m.initial)).toEqual(['DA', 'DA', 'N', 'א']);
  });

  it('tell everyone apart by colours in the largest group', () => {
    const names = Array.from({ length: LIMITS.membersPerGroup }, (_, i) => `x${i}`);
    const worn = [...marksOf(people(names)).values()].map((m) => `${m.piece}+${m.second ?? ''}`);
    expect(new Set(worn).size).toBe(names.length);
    expect(worn.every((w) => w.split('+')[0] !== w.split('+')[1])).toBe(true);
  });
});
