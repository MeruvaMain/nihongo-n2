import { createContext, useContext } from 'react';
import type { Course } from './course';
import type { ContentStore } from './data-loader';
import type { Settings } from './settings';

export interface AppCtx {
  store: ContentStore;
  settings: Settings;
  /** Giáo trình của cấp đang chọn. */
  course: Course;
  today: string;
  /** Tuần nội dung theo trình độ thật (mục đã học), không phụ thuộc lịch. */
  week: number;
  /** Tuần theo lịch, tính từ ngày bắt đầu lộ trình. */
  calWeek: number;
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
