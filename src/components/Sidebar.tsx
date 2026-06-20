/**
 * Left-hand navigation sidebar.
 */
import { BookOpenText, CalendarDays, Settings, type LucideProps } from 'lucide-react';
import type { AppMeta, MotivationalQuote } from '../types';

export type NavKey = 'today' | 'calendar' | 'settings';

interface NavItem {
  key: NavKey;
  label: string;
  icon: React.ComponentType<LucideProps>;
}

const NAV_ITEMS: NavItem[] = [
  { key: 'today', label: 'امروز', icon: CalendarDays },
  { key: 'calendar', label: 'تقویم', icon: CalendarDays },
  { key: 'settings', label: 'تنظیمات', icon: Settings },
];

interface SidebarProps {
  activeKey: NavKey;
  appMeta: AppMeta;
  dailyQuote: MotivationalQuote;
  onNavigate: (key: NavKey) => void;
}

export function Sidebar({ activeKey, appMeta, dailyQuote, onNavigate }: SidebarProps) {
  return (
    <aside className="flex h-full w-64 shrink-0 flex-col border-l border-slate-100 bg-white px-5 py-6 dark:border-slate-700 dark:bg-slate-900">
      <div className="flex flex-col items-center text-center">
        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-400">
          <BookOpenText size={28} strokeWidth={2} />
        </div>
        <h1 className="text-xl font-extrabold text-slate-800 dark:text-slate-100">
          {appMeta.brandName}
        </h1>
        <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">{appMeta.tagline}</p>
      </div>

      <nav className="mt-8 flex flex-col gap-1.5">
        {NAV_ITEMS.map(({ key, label, icon: Icon }) => {
          const isActive = key === activeKey;
          return (
            <button
              key={key}
              type="button"
              onClick={() => onNavigate(key)}
              className={[
                'flex items-center gap-3 rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors',
                isActive
                  ? 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400'
                  : 'text-slate-500 hover:bg-slate-50 dark:text-slate-400 dark:hover:bg-slate-800',
              ].join(' ')}
            >
              <Icon size={18} strokeWidth={2} />
              {label}
            </button>
          );
        })}
      </nav>

      <div className="mt-auto rounded-2xl bg-rose-50 p-5 dark:bg-rose-500/10">
        <span className="text-2xl leading-none text-rose-300 dark:text-rose-500/40">“</span>
        <p className="mt-2 text-sm font-semibold leading-relaxed text-slate-700 dark:text-slate-200">
          {dailyQuote.text}
        </p>
        {dailyQuote.cta && (
          <>
            <div className="my-3 h-px w-8 bg-rose-300 dark:bg-rose-500/40" />
            <p className="text-sm font-bold text-rose-500 dark:text-rose-400">{dailyQuote.cta}</p>
          </>
        )}
      </div>
    </aside>
  );
}
