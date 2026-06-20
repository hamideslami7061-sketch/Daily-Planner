/**
 * Compact calendar box — click opens note modal.
 */
import { useState } from 'react';
import type { AppConfig, StudyTask } from '../types';
import { useTheme } from '../context/ThemeContext';
import { BlockIcon } from './BlockIcon';
import { NoteEditModal } from './NoteEditModal';
import { truncateWords } from '../utils/time';
import { getTaskTimeLabel, resolveTaskStyle } from '../utils/taskStyle';

interface CalendarTaskBoxProps {
  task: StudyTask;
  config: AppConfig;
  onSaveNote: (taskId: string, note: string) => void;
}

export function CalendarTaskBox({ task, config, onSaveNote }: CalendarTaskBoxProps) {
  const { theme } = useTheme();
  const [modalOpen, setModalOpen] = useState(false);
  const [draft, setDraft] = useState(task.note ?? '');
  const style = resolveTaskStyle(task, config, theme === 'dark');

  const openModal = () => {
    setDraft(task.note ?? '');
    setModalOpen(true);
  };

  const commit = () => {
    setModalOpen(false);
    if (draft !== (task.note ?? '')) {
      onSaveNote(task.id, draft);
    }
  };

  const cancel = () => {
    setDraft(task.note ?? '');
    setModalOpen(false);
  };

  const notePreview = task.note ? truncateWords(task.note, 5) : '';
  const timeLabel = getTaskTimeLabel(task);

  return (
    <>
      <div
        data-snap-box
        style={{
          backgroundColor: style.backgroundColor,
          width: 'var(--snap-step-w, 11rem)',
          height: '100%',
        }}
        className={[
          'flex shrink-0 cursor-pointer flex-col rounded-xl p-3 text-white sm:p-3.5',
          'transition-[filter] duration-150 hover:brightness-[1.06]',
        ].join(' ')}
        onClick={openModal}
      >
        <div className="flex items-center gap-2">
          <div
            style={{ backgroundColor: style.iconBg }}
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full sm:h-7 sm:w-7"
          >
            <BlockIcon name={task.icon} size={13} strokeWidth={2.2} />
          </div>
          <span className="truncate text-[11px] font-bold tabular-nums sm:text-xs">{timeLabel}</span>
        </div>

        <h4 className="mt-1.5 truncate text-sm font-bold leading-tight">{task.title}</h4>

        <p
          className={[
            'mt-1 line-clamp-2 text-[11px] leading-snug sm:text-xs',
            task.note ? 'text-white/85' : 'text-white/50 italic',
          ].join(' ')}
        >
          {notePreview || 'برای یادداشت کلیک کن'}
        </p>
      </div>

      {modalOpen && (
        <NoteEditModal
          task={task}
          draft={draft}
          onChange={setDraft}
          onSave={commit}
          onCancel={cancel}
        />
      )}
    </>
  );
}
