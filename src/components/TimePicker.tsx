/**
 * Custom time picker — deliberately NOT the native <input type="time">,
 * which renders with the browser/OS's own styling and can't be themed for
 * light/dark mode. Renders a small popover with separate hour/minute
 * scroll columns, styled to match the rest of the app.
 */
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Clock } from 'lucide-react';
import { pushOverlayLayer, popOverlayLayer } from '../utils/overlayLayers';

interface TimePickerProps {
  label: string;
  value: string; // "HH:mm"
  onChange: (value: string) => void;
  /** Minute increments offered in the minute column. */
  minuteStep?: number;
}

function toFa(n: number): string {
  return n.toLocaleString('fa-IR', { useGrouping: false });
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function TimePicker({ label, value, onChange, minuteStep = 5 }: TimePickerProps) {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<{ top: number; left: number; width: number } | null>(
    null
  );
  const anchorRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const hourListRef = useRef<HTMLDivElement>(null);
  const minuteListRef = useRef<HTMLDivElement>(null);

  const [h, m] = value.split(':').map(Number);
  const safeH = Number.isFinite(h) ? h : 0;
  const safeM = Number.isFinite(m) ? m : 0;

  const hours = Array.from({ length: 24 }, (_, i) => i);
  const minutes = Array.from({ length: Math.ceil(60 / minuteStep) }, (_, i) => i * minuteStep);

  const openPicker = () => {
    const rect = anchorRef.current?.getBoundingClientRect();
    if (rect) {
      setPosition({
        top: rect.bottom + 8,
        left: rect.left,
        width: rect.width,
      });
    }
    setOpen(true);
  };

  useEffect(() => {
    if (!open) return;
    pushOverlayLayer();
    return () => popOverlayLayer();
  }, [open]);

  useEffect(() => {
    if (!open) return;

    const onClickOutside = (e: MouseEvent) => {
      if (
        popoverRef.current &&
        !popoverRef.current.contains(e.target as Node) &&
        !anchorRef.current?.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };

    document.addEventListener('mousedown', onClickOutside);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onClickOutside);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    // Scroll the active hour/minute into view on open.
    requestAnimationFrame(() => {
      const hourEl = hourListRef.current?.querySelector<HTMLElement>('[data-active="true"]');
      hourEl?.scrollIntoView({ block: 'center' });
      const minEl = minuteListRef.current?.querySelector<HTMLElement>('[data-active="true"]');
      minEl?.scrollIntoView({ block: 'center' });
    });
  }, [open]);

  const setHour = (newH: number) => onChange(`${pad2(newH)}:${pad2(safeM)}`);
  const setMinute = (newM: number) => onChange(`${pad2(safeH)}:${pad2(newM)}`);

  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">{label}</span>
      <button
        ref={anchorRef}
        type="button"
        onClick={() => (open ? setOpen(false) : openPicker())}
        className={[
          'flex items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-bold tabular-nums transition-colors',
          'border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100',
          'dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800',
          open ? 'ring-2 ring-rose-200 dark:ring-rose-500/30' : '',
        ].join(' ')}
      >
        <Clock size={14} className="text-slate-400 dark:text-slate-500" />
        {toFa(safeH).padStart(2, '۰')}:{toFa(safeM).padStart(2, '۰')}
      </button>

      {open &&
        position &&
        createPortal(
          <div
            ref={popoverRef}
            style={{ top: position.top, left: position.left, minWidth: Math.max(position.width, 160) }}
            className="fixed z-[60] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-700 dark:bg-slate-800"
          >
            <div className="flex divide-x divide-x-reverse divide-slate-100 dark:divide-slate-700">
              <div ref={hourListRef} className="no-scrollbar h-48 w-1/2 overflow-y-auto py-2">
                {hours.map((hourValue) => (
                  <button
                    key={hourValue}
                    type="button"
                    data-active={hourValue === safeH}
                    onClick={() => setHour(hourValue)}
                    className={[
                      'block w-full px-4 py-2 text-center text-sm font-bold tabular-nums transition-colors',
                      hourValue === safeH
                        ? 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400'
                        : 'text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-700/60',
                    ].join(' ')}
                  >
                    {toFa(hourValue).padStart(2, '۰')}
                  </button>
                ))}
              </div>
              <div ref={minuteListRef} className="no-scrollbar h-48 w-1/2 overflow-y-auto py-2">
                {minutes.map((minuteValue) => (
                  <button
                    key={minuteValue}
                    type="button"
                    data-active={minuteValue === safeM}
                    onClick={() => setMinute(minuteValue)}
                    className={[
                      'block w-full px-4 py-2 text-center text-sm font-bold tabular-nums transition-colors',
                      minuteValue === safeM
                        ? 'bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-400'
                        : 'text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-700/60',
                    ].join(' ')}
                  >
                    {toFa(minuteValue).padStart(2, '۰')}
                  </button>
                ))}
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
