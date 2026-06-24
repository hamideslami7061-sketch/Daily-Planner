/**
 * App.tsx — thin composition root.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Sidebar, type NavKey } from './components/Sidebar';
import { Header } from './components/Header';
import { TaskContainer } from './components/TaskContainer';
import { CalendarTab } from './components/CalendarTab';
import { SettingsTab } from './components/SettingsTab';
import { useScheduleStore } from './hooks/useScheduleStore';
import { useMainVerticalScrollProxy } from './hooks/useSnapScroll';
import { fromDateKey } from './utils/time';
import { getDailyQuote } from './utils/quotes';

function App() {
  const [activeNav, setActiveNav] = useState<NavKey>('today');
  const mainRef = useRef<HTMLElement>(null);

  useMainVerticalScrollProxy(mainRef);

  const {
    store,
    config,
    todayKey,
    getTasksForDate,
    ensureDate,
    updateTaskNote,
    toggleTaskComplete,
    updateTaskTimeForDay,
    addTask,
    deleteTask,
    exportBackup,
    importBackup,
    clearAll,
  } = useScheduleStore();

  useEffect(() => {
    ensureDate(todayKey);
  }, [ensureDate, todayKey]);

  const todayTasks = getTasksForDate(todayKey);
  const todayDate = fromDateKey(todayKey);
  const dailyQuote = useMemo(
    () => getDailyQuote(config.motivationalQuotes, todayDate),
    [config.motivationalQuotes, todayDate]
  );

  return (
    <div
      className="flex h-screen w-full overflow-hidden bg-[var(--surface)] p-4 sm:p-6"
      dir="rtl"
    >
      <div className="mx-auto flex h-full w-full max-w-[1400px] gap-6 rounded-3xl bg-[var(--surface)]">
        <Sidebar
          activeKey={activeNav}
          appMeta={config.appMeta}
          dailyQuote={dailyQuote}
          onNavigate={setActiveNav}
        />

        <main
          ref={mainRef}
          className="flex min-h-0 min-w-0 flex-1 flex-col rounded-3xl bg-white p-6 dark:bg-slate-800 sm:p-8"
        >
          {activeNav === 'today' && (
            <>
              <Header date={todayDate} headerPill={config.appMeta.headerPill} />
              <TaskContainer
                tasks={todayTasks}
                config={config}
                onToggleComplete={(taskId) => toggleTaskComplete(todayKey, taskId)}
              />
            </>
          )}

          {activeNav === 'calendar' && (
            <CalendarTab
              store={store}
              config={config}
              todayKey={todayKey}
              onEnsureDate={ensureDate}
              onSaveNote={(dateKey, taskId, note) => updateTaskNote(dateKey, taskId, note)}
              onUpdateTaskTime={(dateKey, taskId, startTime, endTime) =>
                updateTaskTimeForDay(dateKey, taskId, startTime, endTime)
              }
              onDeleteTask={(dateKey, taskId) => deleteTask(dateKey, taskId)}
              onAddTask={(dateKey, draft) => addTask(dateKey, draft)}
            />
          )}

          {activeNav === 'settings' && (
            <SettingsTab
              onExport={exportBackup}
              onImport={importBackup}
              onClearAll={clearAll}
            />
          )}
        </main>
      </div>
    </div>
  );
}

export default App;
