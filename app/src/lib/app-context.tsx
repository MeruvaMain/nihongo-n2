import { createContext, useContext } from 'react';
import type { ContentStore } from './data-loader';
import type { Settings } from './settings';

export interface AppCtx {
  store: ContentStore;
  settings: Settings;
  today: string;
  week: number; // 1..TOTAL_WEEKS
  usable: (x: { reviewed: boolean }) => boolean;
  reload: () => Promise<void>;
}
export const AppContext = createContext<AppCtx | null>(null);
export function useApp(): AppCtx {
  const c = useContext(AppContext);
  if (!c) throw new Error('AppContext chưa sẵn sàng');
  return c;
}

export const go = (path: string) => {
  location.hash = path;
};
