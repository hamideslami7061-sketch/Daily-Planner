/**
 * Top header: page title, today's Jalali date, and focus pill.
 */
import { CalendarDays, Sun } from 'lucide-react';
import { formatJalaliDate } from '../utils/jalali';

interface HeaderProps {
  date: Date;
  headerPill: string;
}

export function Header({ date, headerPill }: HeaderProps) {
  return (
    <header className="mb-5 shrink-0 flex flex-wrap items-start justify-between gap-4">
      <div>
        <h2 className="text-3xl font-extrabold text-slate-800 dark:text-slate-100">
          برنامه روزانه مطالعه
        </h2>
        <div className="mt-3 flex items-center gap-2 text-slate-400 dark:text-slate-500">
          <CalendarDays size={16} />
          <span className="text-sm font-medium">{formatJalaliDate(date)}</span>
        </div>
      </div>

      <span className="flex items-center gap-2 rounded-full bg-rose-50 px-4 py-2.5 text-sm font-bold text-rose-600 dark:bg-rose-500/10 dark:text-rose-400">
        <Sun size={16} />
        {headerPill}
      </span>
    </header>
  );
}
