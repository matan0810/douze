import { createContext, useContext } from 'react';
import type { Stage } from './Stage';

export const StageContext = createContext<Stage | null>(null);

export function useStage(): Stage {
  const stage = useContext(StageContext);
  if (!stage) throw new Error('useStage outside StageProvider');
  return stage;
}
