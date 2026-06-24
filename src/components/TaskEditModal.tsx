/**
 * Modal for editing an existing day's task — time range, note, and delete.
 * Title/category/icon stay as defined by the template; only per-day time
 * and note are editable here (adding a brand-new block with its own
 * title/category/icon is a separate flow — see AddTaskModal).
 */
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Trash2, TriangleAlert, X } from 'lucide-react';
import type { StudyTask } from '../types';
import { TimePicker } from './TimePicker';
import { findConflicts, isValidRange } from '../utils/conflicts';
import { hasOpenOverlayLayers } from '../utils/overlayLayers';

interface TaskEditModalProps {
  task: StudyTask;
  allTasksForDay: StudyTask[];
  onSave: (changes: { startTime: string; endTime: string; note: string }) => void;
  onDelete: () => void;
  onCancel: () => void;
}

export function TaskEditModal({
  task,
  allTasksForDay,
  onSave,
  onDelete,
  onCancel,
}: TaskEditModalProps) {
  const [startTime, setStartTime] = useState(task.startTime);
  const [endTime, setEndTime] = useState(task.endTime);
  const [note, setNote] = useState(task.note ?? '');
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    textareaRef.current?.focus();
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !hasOpenOverlayLayers()) onCancel();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onCancel]);

  const rangeValid = isValidRange(startTime, endTime);
  const { hasConflict, conflictingTasks } = findConflicts(
    allTasksForDay,
    startTime,
    endTime,
    task.id
  );
  const canSave = rangeValid && !hasConflict;

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="ویرایش باکس"
      onClick={onCancel}
    >
      <div className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm" />

      <div
        className="relative z-10 w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl dark:bg-slate-800"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4">
          <h3 className="text-lg font-extrabold text-slate-800 dark:text-slate-100">
            {task.title}
          </h3>
        </div>

        <div className="flex items-center gap-3">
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

        <textarea
          ref={textareaRef}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && canSave) {
              e.preventDefault();
              onSave({ startTime, endTime, note });
            }
          }}
          placeholder="برنامه این باکس را بنویس…"
          rows={5}
          className="allow-select mt-4 w-full resize-none rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm leading-relaxed text-slate-800 outline-none focus:border-slate-300 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-slate-500"
        />

        <div className="mt-5 flex gap-3">
          <button
            type="button"
            disabled={!canSave}
            onClick={() => onSave({ startTime, endTime, note })}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-rose-500 px-4 py-2.5 text-sm font-bold text-white hover:bg-rose-600 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500 dark:disabled:bg-slate-700 dark:disabled:text-slate-400"
          >
            <Check size={16} />
            تایید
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

        <div className="mt-3 border-t border-slate-100 pt-3 dark:border-slate-700">
          {!confirmingDelete ? (
            <button
              type="button"
              onClick={() => setConfirmingDelete(true)}
              className="flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold text-slate-400 hover:bg-slate-50 hover:text-rose-500 dark:text-slate-500 dark:hover:bg-slate-700/50 dark:hover:text-rose-400"
            >
              <Trash2 size={14} />
              حذف این باکس
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <span className="flex-1 text-xs font-semibold text-slate-500 dark:text-slate-400">
                مطمئنی؟ این باکس فقط از همین روز حذف می‌شود.
              </span>
              <button
                type="button"
                onClick={onDelete}
                className="rounded-lg bg-rose-500 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-600"
              >
                حذف شود
              </button>
              <button
                type="button"
                onClick={() => setConfirmingDelete(false)}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-700"
              >
                نه
              </button>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
