/**
 * Modal for adding a brand-new block to one specific day only.
 * Unlike editing an existing block, a new block needs its own title,
 * category (which drives its color), and icon, plus a time range that
 * doesn't conflict with anything already on that day.
 */
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, TriangleAlert, X } from 'lucide-react';
import type { AppConfig, BlockCategory, IconName, StudyTask } from '../types';
import { TimePicker } from './TimePicker';
import { BlockIcon } from './BlockIcon';
import { findConflicts, isValidRange } from '../utils/conflicts';
import { hasOpenOverlayLayers } from '../utils/overlayLayers';
import { CATEGORY_LABELS, CATEGORY_OPTIONS, ICON_OPTIONS } from '../data/categoryLabels';
import { useTheme } from '../context/ThemeContext';

interface AddTaskModalProps {
  config: AppConfig;
  allTasksForDay: StudyTask[];
  onAdd: (draft: {
    title: string;
    startTime: string;
    endTime: string;
    category: BlockCategory;
    icon: IconName;
  }) => void;
  onCancel: () => void;
}

export function AddTaskModal({ config, allTasksForDay, onAdd, onCancel }: AddTaskModalProps) {
  const { theme } = useTheme();
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<BlockCategory>('light');
  const [icon, setIcon] = useState<IconName>('lamp');
  const [startTime, setStartTime] = useState('19:00');
  const [endTime, setEndTime] = useState('20:00');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !hasOpenOverlayLayers()) onCancel();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onCancel]);

  const rangeValid = isValidRange(startTime, endTime);
  const { hasConflict, conflictingTasks } = findConflicts(allTasksForDay, startTime, endTime);
  const titleValid = title.trim().length > 0;
  const canSave = rangeValid && !hasConflict && titleValid;

  const categoryColor = (cat: BlockCategory) =>
    (theme === 'dark' ? config.categoryStyles[cat]?.colorDark : config.categoryStyles[cat]?.colorLight) ??
    '#9aa1ab';
  const previewColor = categoryColor(category);

  const submit = () => {
    if (!canSave) return;
    onAdd({ title: title.trim(), startTime, endTime, category, icon });
  };

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="افزودن باکس جدید"
      onClick={onCancel}
    >
      <div className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm" />

      <div
        className="relative z-10 w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl dark:bg-slate-800"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center gap-3">
          <div
            style={{ backgroundColor: previewColor }}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-white"
          >
            <BlockIcon name={icon} size={18} strokeWidth={2.2} />
          </div>
          <h3 className="text-lg font-extrabold text-slate-800 dark:text-slate-100">
            افزودن باکس جدید
          </h3>
        </div>

        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="عنوان باکس…"
          className="allow-select w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm font-bold text-slate-800 outline-none focus:border-slate-300 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-slate-500"
        />

        <div className="mt-4 flex items-center gap-3">
          <TimePicker label="از ساعت" value={startTime} onChange={setStartTime} />
          <TimePicker label="تا ساعت" value={endTime} onChange={setEndTime} />
        </div>

        {!rangeValid && (
          <div className="mt-3 flex items-center gap-2 rounded-xl bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-700 dark:bg-amber-500/10 dark:text-amber-400">
            <TriangleAlert size={14} className="shrink-0" />
            بازه زمانی نامعتبر است.
          </div>
        )}

        {rangeValid && hasConflict && (
          <div className="mt-3 flex items-start gap-2 rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-600 dark:bg-rose-500/10 dark:text-rose-400">
            <TriangleAlert size={14} className="mt-0.5 shrink-0" />
            <span>
              این بازه با «{conflictingTasks.map((t) => t.title).join('، ')}» تداخل دارد. لطفاً
              ساعت دیگری انتخاب کن.
            </span>
          </div>
        )}

        <div className="mt-4">
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">دسته‌بندی</span>
          <div className="mt-2 flex flex-wrap gap-2">
            {CATEGORY_OPTIONS.map((cat) => {
              const color = categoryColor(cat);
              const isActive = cat === category;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  style={isActive ? { backgroundColor: color } : undefined}
                  className={[
                    'rounded-full px-3 py-1.5 text-xs font-bold transition-colors',
                    isActive
                      ? 'text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-700 dark:text-slate-300 dark:hover:bg-slate-600',
                  ].join(' ')}
                >
                  {CATEGORY_LABELS[cat]}
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-4">
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">آیکون</span>
          <div className="mt-2 flex flex-wrap gap-2">
            {ICON_OPTIONS.map((iconName) => {
              const isActive = iconName === icon;
              return (
                <button
                  key={iconName}
                  type="button"
                  onClick={() => setIcon(iconName)}
                  style={isActive ? { backgroundColor: previewColor } : undefined}
                  className={[
                    'flex h-9 w-9 items-center justify-center rounded-full transition-colors',
                    isActive
                      ? 'text-white'
                      : 'bg-slate-100 text-slate-500 hover:bg-slate-200 dark:bg-slate-700 dark:text-slate-300 dark:hover:bg-slate-600',
                  ].join(' ')}
                >
                  <BlockIcon name={iconName} size={16} strokeWidth={2.2} />
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-5 flex gap-3">
          <button
            type="button"
            disabled={!canSave}
            onClick={submit}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-rose-500 px-4 py-2.5 text-sm font-bold text-white hover:bg-rose-600 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500 dark:disabled:bg-slate-700 dark:disabled:text-slate-400"
          >
            <Check size={16} />
            افزودن
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-700"
          >
            <X size={16} />
            انصراف
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
