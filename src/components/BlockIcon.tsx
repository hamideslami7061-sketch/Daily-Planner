/**
 * Maps our data-level `IconName` strings to actual Lucide icon components.
 * Keeping this indirection means data files never import from lucide-react
 * directly, so the icon set can be swapped later without touching data.
 */
import {
  BookOpen,
  Coffee,
  Lamp,
  UtensilsCrossed,
  Library,
  Brain,
  ClipboardCheck,
  type LucideProps,
} from 'lucide-react';
import type { IconName } from '../types';

const ICON_MAP: Record<IconName, React.ComponentType<LucideProps>> = {
  'book-open': BookOpen,
  coffee: Coffee,
  lamp: Lamp,
  utensils: UtensilsCrossed,
  books: Library,
  brain: Brain,
  'clipboard-check': ClipboardCheck,
};

interface BlockIconProps extends LucideProps {
  name: IconName;
}

export function BlockIcon({ name, ...props }: BlockIconProps) {
  const Icon = ICON_MAP[name];
  return <Icon {...props} />;
}
