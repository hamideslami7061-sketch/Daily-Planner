/**
 * Default static configuration — the "constants" section at the top of db.json.
 * Everything here is editable via Settings → backup export/import.
 */
import type { AppConfig, AppDatabase } from '../types';

export const DEFAULT_CATEGORY_STYLES: AppConfig['categoryStyles'] = {
  heavy: { colorLight: '#c8333c', colorDark: '#7a2228' },
  buffer: { colorLight: '#4fa550', colorDark: '#588558' },
  light: { colorLight: '#3d7ad6', colorDark: '#33598f' },
  dinner: { colorLight: '#d6850f', colorDark: '#bd7a26' },
  lighter: { colorLight: '#5aa8e8', colorDark: '#6396bd' },
  vocab: { colorLight: '#8a72d6', colorDark: '#7d6fae' },
  summary: { colorLight: '#8793a6', colorDark: '#71777f' },
};

export const DEFAULT_BLOCK_TEMPLATES: AppConfig['blockTemplates'] = [
  {
    slotId: '1300',
    startTime: '13:00',
    endTime: '14:30',
    displayTime: '۱۳:۰۰ تا ۱۴:۳۰',
    category: 'heavy',
    title: 'بلاک اصلی',
    icon: 'book-open',
    isMainBlock: true,
    hasInternalBreak: true,
  },
  {
    slotId: '1430',
    startTime: '14:30',
    endTime: '16:00',
    displayTime: '۱۴:۳۰ تا ۱۶:۰۰',
    category: 'heavy',
    title: 'بلاک اصلی',
    icon: 'book-open',
    isMainBlock: true,
    hasInternalBreak: true,
  },
  {
    slotId: '1600',
    startTime: '16:00',
    endTime: '17:30',
    displayTime: '۱۶:۰۰ تا ۱۷:۳۰',
    category: 'heavy',
    title: 'درسنامه سنگین',
    icon: 'book-open',
    hasInternalBreak: true,
  },
  {
    slotId: '1730',
    startTime: '17:30',
    endTime: '19:00',
    displayTime: '۱۷:۳۰ تا ۱۹:۰۰',
    category: 'buffer',
    title: 'بافر / انعطاف',
    icon: 'coffee',
    hasInternalBreak: true,
  },
  {
    slotId: '1900',
    startTime: '19:00',
    endTime: '20:30',
    displayTime: '۱۹:۰۰ تا ۲۰:۳۰',
    category: 'light',
    title: 'بلاک مفهومی',
    icon: 'lamp',
    hasInternalBreak: true,
  },
  {
    slotId: '2030',
    startTime: '20:30',
    endTime: '21:30',
    displayTime: '۲۰:۳۰ تا ۲۱:۳۰',
    category: 'dinner',
    title: 'استراحت و شام',
    icon: 'utensils',
  },
  {
    slotId: '2130',
    startTime: '21:30',
    endTime: '23:00',
    displayTime: '۲۱:۳۰ تا ۲۳:۰۰',
    category: 'lighter',
    title: 'بلاک سبک',
    icon: 'books',
    hasInternalBreak: true,
  },
  {
    slotId: '0030',
    startTime: '00:30',
    endTime: '01:00',
    displayTime: '۰۰:۳۰ تا ۰۱:۰۰',
    category: 'vocab',
    title: 'بلاک زبان',
    icon: 'brain',
  },
  {
    slotId: '0100',
    startTime: '01:00',
    endTime: '01:30',
    displayTime: '۰۱:۰۰ تا ۰۱:۳۰',
    category: 'summary',
    title: 'جمع‌بندی روز',
    icon: 'clipboard-check',
  },
];

export const DEFAULT_MOTIVATIONAL_QUOTES: AppConfig['motivationalQuotes'] = [
  { text: 'نظم امروز، آزادی فرداست.', cta: 'ادامه بده! 🚀' },
  { text: 'هر روز یک قدم، به هدف نزدیک‌تر.', cta: 'ادامه بده! 🚀' },
  { text: 'تمرکز امروز، موفقیت فرداست.', cta: 'بزن بریم! 💪' },
];

export const DEFAULT_APP_META: AppConfig['appMeta'] = {
  brandName: 'استادی فلو',
  tagline: 'برنامه‌ریزی • تمرکز • پیشرفت',
  headerPill: 'تمرکز کن',
};

export const DEFAULT_CONFIG: AppConfig = {
  blockTemplates: DEFAULT_BLOCK_TEMPLATES,
  categoryStyles: DEFAULT_CATEGORY_STYLES,
  motivationalQuotes: DEFAULT_MOTIVATIONAL_QUOTES,
  appMeta: DEFAULT_APP_META,
};

export function createDefaultDatabase(): AppDatabase {
  return {
    version: 1,
    config: structuredClone(DEFAULT_CONFIG),
    days: {},
  };
}
