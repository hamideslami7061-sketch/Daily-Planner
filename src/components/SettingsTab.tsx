/**
 * Settings tab — theme, backup export/import, and data management.
 */
import { useRef, useState } from 'react';
import {
  Moon,
  Sun,
  Download,
  Upload,
  Trash2,
  Settings,
  AlertTriangle,
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

interface SettingsTabProps {
  onExport: () => string;
  onImport: (raw: unknown) => void;
  onClearAll: () => void;
}

export function SettingsTab({ onExport, onImport, onClearAll }: SettingsTabProps) {
  const { theme, toggleTheme } = useTheme();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [pasteJson, setPasteJson] = useState('');
  const [showPasteArea, setShowPasteArea] = useState(false);

  const handleExport = () => {
    const json = onExport();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `study-flow-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = (raw: string) => {
    try {
      const parsed = JSON.parse(raw);
      onImport(parsed);
      setImportStatus('نسخه پشتیبان با موفقیت وارد شد. داده‌های هم‌پوشان جایگزین شدند.');
      setPasteJson('');
      setShowPasteArea(false);
    } catch {
      setImportStatus('خطا در خواندن JSON. لطفاً ساختار را بررسی کنید.');
    }
  };

  const handleImportFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      handleImportJson(reader.result as string);
    };
    reader.readAsText(file);
  };

  const handleClear = () => {
    onClearAll();
    setShowClearConfirm(false);
    setImportStatus('تمام داده‌ها حذف شدند. تنظیمات پیش‌فرض بازیابی شد.');
  };

  return (
    <div className="flex h-full flex-col">
      <div className="mb-8 flex items-center gap-3">
        <Settings size={22} className="text-rose-500" />
        <h2 className="text-xl font-extrabold text-slate-800 dark:text-slate-100">تنظیمات</h2>
      </div>

      <div className="no-scrollbar flex-1 space-y-6 overflow-y-auto pb-4">
        {/* Theme */}
        <section className="rounded-2xl border border-slate-100 bg-slate-50/50 p-6 dark:border-slate-700 dark:bg-slate-800/50">
          <h3 className="mb-4 text-sm font-bold text-slate-700 dark:text-slate-200">ظاهر</h3>
          <button
            type="button"
            onClick={toggleTheme}
            className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-600 transition-colors hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
          >
            {theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
            {theme === 'light' ? 'فعال‌سازی حالت تیره' : 'فعال‌سازی حالت روشن'}
          </button>
        </section>

        {/* Backup */}
        <section className="rounded-2xl border border-slate-100 bg-slate-50/50 p-6 dark:border-slate-700 dark:bg-slate-800/50">
          <h3 className="mb-2 text-sm font-bold text-slate-700 dark:text-slate-200">
            نسخه پشتیبان
          </h3>
          <p className="mb-5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            فایل JSON شامل تنظیمات ثابت (بلاک‌ها، رنگ‌ها، متن‌های انگیزشی) و داده‌های روزانه
            (یادداشت‌ها) است. بخش ثابت در ابتدای فایل و داده‌های روزانه در بخش days قرار دارد.
          </p>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={handleExport}
              className="flex items-center gap-2 rounded-xl bg-rose-500 px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-rose-600"
            >
              <Download size={16} />
              خروجی نسخه پشتیبان
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-600 transition-colors hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
            >
              <Upload size={16} />
              ورودی نسخه پشتیبان
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleImportFile(file);
                e.target.value = '';
              }}
            />

            <button
              type="button"
              onClick={() => setShowPasteArea((v) => !v)}
              className="rounded-xl border border-dashed border-slate-300 px-5 py-3 text-sm font-semibold text-slate-500 transition-colors hover:bg-slate-50 dark:border-slate-600 dark:text-slate-400 dark:hover:bg-slate-700"
            >
              {showPasteArea ? 'بستن ویرایشگر' : 'چسباندن JSON'}
            </button>
          </div>

          {showPasteArea && (
            <div className="mt-5 space-y-3">
              <textarea
                value={pasteJson}
                onChange={(e) => setPasteJson(e.target.value)}
                placeholder='{"version":1,"config":{...},"days":{...}}'
                rows={10}
                className="no-scrollbar w-full resize-y rounded-xl border border-slate-200 bg-white p-4 font-mono text-xs leading-relaxed text-slate-700 outline-none focus:border-rose-300 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200"
              />
              <button
                type="button"
                disabled={!pasteJson.trim()}
                onClick={() => handleImportJson(pasteJson)}
                className="rounded-xl bg-slate-700 px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-slate-800 disabled:opacity-40 dark:bg-slate-600 dark:hover:bg-slate-500"
              >
                اعمال JSON
              </button>
            </div>
          )}

          {importStatus && (
            <p className="mt-4 rounded-xl bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400">
              {importStatus}
            </p>
          )}
        </section>

        {/* Danger zone */}
        <section className="rounded-2xl border border-red-100 bg-red-50/30 p-6 dark:border-red-500/20 dark:bg-red-500/5">
          <h3 className="mb-2 flex items-center gap-2 text-sm font-bold text-red-600 dark:text-red-400">
            <AlertTriangle size={16} />
            حذف داده‌ها
          </h3>
          <p className="mb-5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            تمام یادداشت‌ها و برنامه‌ریزی‌های روزانه حذف می‌شوند و تنظیمات به حالت پیش‌فرض
            برمی‌گردند. این عمل قابل بازگشت نیست.
          </p>

          {!showClearConfirm ? (
            <button
              type="button"
              onClick={() => setShowClearConfirm(true)}
              className="flex items-center gap-2 rounded-xl border border-red-200 bg-white px-5 py-3 text-sm font-semibold text-red-600 transition-colors hover:bg-red-50 dark:border-red-500/30 dark:bg-slate-800 dark:text-red-400 dark:hover:bg-red-500/10"
            >
              <Trash2 size={16} />
              حذف تمام داده‌های فعلی
            </button>
          ) : (
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={handleClear}
                className="rounded-xl bg-red-600 px-5 py-3 text-sm font-bold text-white hover:bg-red-700"
              >
                بله، همه را حذف کن
              </button>
              <button
                type="button"
                onClick={() => setShowClearConfirm(false)}
                className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-600 dark:text-slate-300"
              >
                انصراف
              </button>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
