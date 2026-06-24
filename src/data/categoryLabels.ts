/**
 * Display metadata for categories and icons — used by the Add Task modal's
 * pickers. Kept separate from defaultConfig.ts since this is UI labeling,
 * not user-editable schedule data.
 */
import type { BlockCategory, IconName } from '../types';

export const CATEGORY_LABELS: Record<BlockCategory, string> = {
  heavy: 'سنگین',
  buffer: 'بافر / انعطاف',
  light: 'مفهومی',
  dinner: 'استراحت',
  lighter: 'سبک',
  vocab: 'زبان',
  summary: 'جمع‌بندی',
};

export const CATEGORY_OPTIONS: BlockCategory[] = [
  'heavy',
  'light',
  'lighter',
  'vocab',
  'summary',
  'buffer',
  'dinner',
];

export const ICON_OPTIONS: IconName[] = [
  'book-open',
  'books',
  'brain',
  'lamp',
  'clipboard-check',
  'coffee',
  'utensils',
];
