/**
 * Visual styling per block category — colors, icon background.
 * Centralizing this means TaskBlock stays purely presentational
 * and new categories only require one new entry here.
 */
import type { BlockCategory } from '../types';

export interface CategoryStyle {
  /** Tailwind classes for the card background. */
  bg: string;
  /** Tailwind classes for the small icon-circle background. */
  iconBg: string;
  /** Tailwind classes for the duration pill background. */
  pillBg: string;
}

export const CATEGORY_STYLES: Record<BlockCategory, CategoryStyle> = {
  heavy: {
    bg: 'bg-[#9b2c33] dark:bg-[#7a2228]',
    iconBg: 'bg-white/15',
    pillBg: 'bg-black/20',
  },
  buffer: {
    bg: 'bg-[#6fa46f] dark:bg-[#588558]',
    iconBg: 'bg-white/15',
    pillBg: 'bg-black/15',
  },
  light: {
    bg: 'bg-[#3f6fb0] dark:bg-[#33598f]',
    iconBg: 'bg-white/15',
    pillBg: 'bg-black/15',
  },
  dinner: {
    bg: 'bg-[#e0922f] dark:bg-[#bd7a26]',
    iconBg: 'bg-white/15',
    pillBg: 'bg-black/15',
  },
  lighter: {
    bg: 'bg-[#7fb3df] dark:bg-[#6396bd]',
    iconBg: 'bg-white/20',
    pillBg: 'bg-black/10',
  },
  vocab: {
    bg: 'bg-[#9d8fcf] dark:bg-[#7d6fae]',
    iconBg: 'bg-white/15',
    pillBg: 'bg-black/15',
  },
  summary: {
    bg: 'bg-[#9aa1ab] dark:bg-[#71777f]',
    iconBg: 'bg-white/15',
    pillBg: 'bg-black/15',
  },
};
