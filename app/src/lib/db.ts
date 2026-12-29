// IndexedDB qua Dexie. Nội dung học (content/meta) tách khỏi tiến độ cá nhân (các bảng còn lại).
import Dexie, { type EntityTable } from 'dexie';
import type { ReviewEntry, StoredCard } from './fsrs';
import { BASE_DB, currentDb } from './member';
import type { ContentKind, Skill } from './types';

export interface ContentRow { id: string; kind: ContentKind; level: string; data: unknown }
export interface MetaRow { key: string; value: unknown }
export interface SkillStat { correct: number; wrong: number }
export interface SessionRow {
  date: string;
  /** 'regular' = vừa nghỉ dài nhưng chọn học phiên thường thay vì phiên quay lại. */
  mode: 'normal' | 'tired' | 'regular';
  blocks: Record<string, { status: 'done' | 'skipped'; seconds: number }>;
  stats: Partial<Record<Skill, SkillStat>>;
  /** Kết quả theo từng dạng câu, khóa là `${cấp}:${dạng}` (vd '3:context'); dùng cho trang Điểm yếu. */
  formats?: Record<string, SkillStat>;
  reviewed: number;
  /** Mục mới đã học trong bài; có thì tính là ngày đã học. */
  learned?: number;
  seconds: number;
  finished: boolean;
  updatedAt: number;
}
export interface TiktokRow { date: string; minutes: number }
export interface MistakeRow {
  id: string; // `${skill}:${refId}`
  skill: Skill;
  refId: string;
  questionId?: string;
  label: string; // hiển thị ngắn: câu hỏi / từ
  detail?: string; // đáp án đúng, giải thích
  count: number;
  firstTs: number;
  lastTs: number;
  fixedCount: number;
  note: string;
}
export interface AttemptRow {
  id?: number;
  kind: 'reading' | 'listening' | 'check' | 'weekReview' | 'weekTest' | 'grammarQuiz' | 'mistakes' | 'mock' | 'drill' | 'verbs' | 'write' | 'weak' | 'lesson';
  refId?: string;
  date: string;
  ts: number;
  correct: number;
  total: number;
  seconds: number;
  unknownWords?: string[];
  /** Thi thử: điểm quy đổi trên 180. */
  score?: number;
}
export interface TrackerRow { week: number; overrides: Record<string, boolean> }
export interface SettingRow { key: string; value: unknown }

export type AppDb = Dexie & {
  content: EntityTable<ContentRow, 'id'>;
  meta: EntityTable<MetaRow, 'key'>;
  cards: EntityTable<StoredCard, 'id'>;
  reviews: EntityTable<ReviewEntry, 'id'>;
  sessions: EntityTable<SessionRow, 'date'>;
  tiktok: EntityTable<TiktokRow, 'date'>;
  mistakes: EntityTable<MistakeRow, 'id'>;
  attempts: EntityTable<AttemptRow, 'id'>;
  tracker: EntityTable<TrackerRow, 'week'>;
  settings: EntityTable<SettingRow, 'key'>;
};

function open(name: string): AppDb {
  const d = new Dexie(name) as AppDb;
  d.version(1).stores({
    content: 'id, kind, level',
    meta: 'key',
    cards: 'id, itemId, kind, dueTs, state, introducedOn',
    reviews: '++id, cardId, itemId, ts, date',
    sessions: 'date',
    tiktok: 'date',
    mistakes: 'id, skill, lastTs',
    attempts: '++id, kind, refId, date',
    tracker: 'week',
    settings: 'key'
  });
  return d;
}

/** Tiến độ của người đang mở khung. */
export const db = open(currentDb);
/** Bài học, dùng chung cho mọi khung trên máy. */
export const contentDb = currentDb === BASE_DB ? db : open(BASE_DB);

/** Tiến độ mục tiếng Trung của người đang mở khung: database riêng, không lẫn với tiếng Nhật. */
export const zhDbName = (name: string) => `${name}-zh`;
export const zhDb = open(zhDbName(currentDb));

/** Các bảng thuộc "tiến độ cá nhân" – được sao lưu/khôi phục. */
export const PROGRESS_TABLES = ['cards', 'reviews', 'sessions', 'tiktok', 'mistakes', 'attempts', 'tracker', 'settings'] as const;
