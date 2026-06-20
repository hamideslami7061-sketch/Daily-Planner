/**
 * Modal overlay for editing a box note — blurs the page behind.
 */
import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Check, X } from 'lucide-react';
import type { StudyTask } from '../types';
import { getTaskTimeLabel } from '../utils/taskStyle';

interface NoteEditModalProps {
  task: StudyTask;
  draft: string;
  onChange: (value: string) => void;
  onSave: () => void;
  onCancel: () => void;
}

export function NoteEditModal({
  task,
  draft,
  onChange,
  onSave,
  onCancel,
}: NoteEditModalProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    textareaRef.current?.focus();
    textareaRef.current?.setSelectionRange(draft.length, draft.length);
  }, [draft.length]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onCancel]);

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="ویرایش یادداشت"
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
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {getTaskTimeLabel(task)}
          </p>
        </div>

        <textarea
          ref={textareaRef}
          value={draft}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
              e.preventDefault();
              onSave();
            }
          }}
          placeholder="برنامه این باکس را بنویس…"
          rows={6}
          className="allow-select w-full resize-none rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm leading-relaxed text-slate-800 outline-none focus:border-rose-300 focus:ring-2 focus:ring-rose-100 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100 dark:focus:ring-rose-500/20"
        />

        <div className="mt-5 flex gap-3">
          <button
            type="button"
            onClick={onSave}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-rose-500 px-4 py-2.5 text-sm font-bold text-white hover:bg-rose-600"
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
      </div>
    </div>,
    document.body
  );
}
