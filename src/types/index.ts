/**
 * Core type definitions for the Daily Study Planner.
 */

export type BlockCategory =
  | 'heavy'
  | 'buffer'
  | 'light'
  | 'dinner'
  | 'lighter'
  | 'vocab'
  | 'summary';

export type IconName =
  | 'book-open'
  | 'coffee'
  | 'lamp'
  | 'utensils'
  | 'books'
  | 'brain'
  | 'clipboard-check';

export interface CategoryStyleConfig {
  colorLight: string;
  colorDark: string;
}

export interface BlockTemplate {
  /** Stable slot id, e.g. "1300" — used in task ids. */
  slotId: string;
  startTime: string;
  endTime: string;
  /** Optional display override, e.g. "۱۳:۰۰ تا ۱۴:۳۰" or "۱۳:۱۵ تا ۱۴:۰۰". */
  displayTime?: string;
  category: BlockCategory;
  title: string;
  icon: IconName;
  isMainBlock?: boolean;
  /** Per-block color overrides (falls back to category colors). */
  colorLight?: string;
  colorDark?: string;
  hasInternalBreak?: boolean;
  restMinutes?: number;
}

export interface MotivationalQuote {
  text: string;
  cta?: string;
}

export interface AppMeta {
  brandName: string;
  tagline: string;
  headerPill: string;
}

export interface AppConfig {
  blockTemplates: BlockTemplate[];
  categoryStyles: Record<BlockCategory, CategoryStyleConfig>;
  motivationalQuotes: MotivationalQuote[];
  appMeta: AppMeta;
}

export interface StudyTask {
  id: string;
  startTime: string;
  endTime: string;
  displayTime?: string;
  category: BlockCategory;
  title: string;
  durationMinutes: number;
  icon: IconName;
  isMainBlock?: boolean;
  colorLight?: string;
  colorDark?: string;
  studyMinutes?: number;
  restMinutes?: number;
  completed?: boolean;
  note?: string;
}

export interface DaySchedule {
  isoDate: string;
  tasks: StudyTask[];
}

export type ScheduleStore = Record<string, DaySchedule>;

/**
 * Full JSON database — static config first, dynamic day data after.
 * Export/import uses this exact shape.
 */
export interface AppDatabase {
  version: number;
  config: AppConfig;
  days: ScheduleStore;
}

export type ThemeMode = 'light' | 'dark';
