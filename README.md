# Study Flow — Daily Study Planner

A pixel-faithful React + TypeScript rebuild of the "Daily Study Planner" UI, with Jalali (Persian/Shamsi) dates, light/dark mode, per-day editable notes, and a fully data-driven schedule built from your exact block structure.

## Stack

- **React 18 + TypeScript**
- **Vite** — dev server & build
- **Tailwind CSS v3** — styling (matches the reference design's spacing, radius, flat colors)
- **lucide-react** — icons
- **jalaali-js** — Gregorian ⇄ Jalali date conversion

## Why your `tailwindcss init -p` failed

Tailwind **v4** removed the standalone CLI binary that `npx tailwindcss init -p` relies on — that's the "could not determine executable to run" error. This project pins `tailwindcss@^3.4.15` in `package.json`, so the classic v3 workflow (`tailwind.config.js` + `postcss.config.js`, already included here) works out of the box.

## Setup

```bash
# 1. Install dependencies
npm install

# 2. Start the dev server
npm run dev
# -> http://localhost:5173

# 3. Production build
npm run build
npm run preview
```

No extra steps needed — `tailwind.config.js`, `postcss.config.js`, and all type declarations are already in place.

## Project structure

```
src/
├── components/
│   ├── Sidebar.tsx          # Nav, brand, theme toggle, quote card
│   ├── Header.tsx           # Title + Jalali date + "Stay Focused" pill (Today tab)
│   ├── TaskContainer.tsx    # Today tab's scrollable list, owns empty-state
│   ├── TimelineRow.tsx      # Time label + dot/line + a TaskBlock (Today tab)
│   ├── TaskBlock.tsx        # Read-only colored card + note preview (Today tab)
│   ├── CalendarTab.tsx      # Calendar tab page: toolbar + day rows, windowed nav
│   ├── CalendarRow.tsx      # One day's row: Jalali label + scrollable boxes
│   ├── CalendarTaskBox.tsx  # ONE EDITABLE BOX — click to open textarea, save on blur
│   └── BlockIcon.tsx        # IconName -> Lucide icon indirection
├── context/
│   └── ThemeContext.tsx     # light/dark mode, persisted to localStorage
├── data/
│   ├── defaultSchedule.ts   # The box TEMPLATE (time-slots), generated not hardcoded
│   ├── categoryStyles.ts    # Color per category (single source of truth)
│   └── scheduleStore.ts     # JSON-file-shaped persistence (load/save/getOrCreateDay)
├── hooks/
│   └── useScheduleStore.ts  # Owns the full multi-day store + all mutations
├── types/
│   ├── index.ts             # StudyTask, BlockCategory, IconName, ScheduleStore, etc.
│   └── jalaali-js.d.ts      # Type declarations (jalaali-js ships no types)
├── utils/
│   ├── time.ts              # Minute-precise time math + Gregorian date-key helpers
│   └── jalali.ts            # Gregorian -> Jalali formatting helpers (full/compact/month)
├── App.tsx                  # Composition root + tab switching
├── main.tsx                 # Entry point, wraps App in ThemeProvider
└── index.css                # Tailwind directives + CSS variables for theming
```

## The data model: Gregorian backend, Jalali display

This is the most important architectural rule in the app, and it's enforced at the file-boundary level:

- **`src/data/scheduleStore.ts`** is the "database." It stores one `DaySchedule` per day, keyed by **Gregorian ISO date** (`"YYYY-MM-DD"`), in exactly the shape a real `db.json` file or a `/api/schedule` REST endpoint would use:
  ```json
  {
    "2026-06-19": { "isoDate": "2026-06-19", "tasks": [ { "id": "...", "note": "...", "startTime": "13:00", "..." : "..." } ] },
    "2026-06-20": { "isoDate": "2026-06-20", "tasks": [ "..." ] }
  }
  ```
  Right now this is persisted to `localStorage` (browsers have no filesystem), but the shape is deliberately identical to a JSON file, so swapping in a real backend later is a one-file change: replace `loadStore`/`saveStore` in `scheduleStore.ts` with `fetch()` calls and nothing else in the app needs to change.

- **Jalali conversion happens ONLY at display time**, via `src/utils/jalali.ts`, inside components (`Header`, `CalendarRow`, `CalendarTab`'s month label). Nothing upstream of the UI ever sees or stores a Jalali date — this avoids leap-year/month-length bugs ever touching saved data.

- **`src/utils/time.ts`** has the Gregorian-key helpers: `toDateKey(date)` and `fromDateKey(key)`. These use local Y/M/D (never `.toISOString()`, which shifts to UTC and can silently roll the date over near midnight).

## Per-day, per-box editable notes (new)

Every box (time-slot) on every day can now hold its own free-text note:

- **Today tab = dashboard.** Shows today's boxes (from the `defaultSchedule.ts` template) with whatever notes were saved for today, read-only, via `TaskBlock`. A note preview (≤5 words + `…`) appears under the description if a note exists.
- **Calendar tab = the editor.** Shows a row per day (`CalendarRow`), each containing that day's boxes (`CalendarTaskBox`) in a horizontally-scrollable strip. **Click any box** to open an inline textarea; type anything; click away (blur) or press `Escape` to save and collapse back down. The collapsed view always shows a ≤5-word preview, ellipsized, and never overflows the box.
- Notes are scoped to `(date, box)` — the same 13:00 "بلاک اصلی" box on two different days holds two completely independent notes, because each box's `id` is built from `${dateKey}_${startTime}` (see `buildScheduleForDate` in `defaultSchedule.ts`).
- Calendar navigation moves in 7-day windows (`◀ / ▶` + a "امروز" jump button), with a Jalali month/year label in the toolbar — a professional, row-based, time-block-first agenda view rather than a heavy month-grid.

### Adding a new block to the template

Unchanged from before — add one entry to `BLOCK_DEFINITIONS` in `src/data/defaultSchedule.ts`:

```ts
{
  startTime: '23:00',
  endTime: '00:30',
  category: 'lighter',     // pick or add a BlockCategory in src/types/index.ts
  title: 'مرور نهایی',
  description: '...',
  icon: 'books',            // pick or add an IconName + map it in BlockIcon.tsx
  hasInternalBreak: true,   // true => 15-min rest auto-deducted from duration
}
```

New days created after this change will include the new block automatically. Existing saved days keep whatever boxes they were created with — by design, so editing the template doesn't retroactively rewrite history.

### Adding a new category color

Add one entry to `CATEGORY_STYLES` in `src/data/categoryStyles.ts` — both `TaskBlock` and `CalendarTaskBox` pick it up automatically.

## Light / Dark mode

Toggled from the sidebar button. Persisted to `localStorage` under `study-flow-theme`, falls back to the OS `prefers-color-scheme` on first load. Implemented via a `.dark` class on `<html>` (Tailwind `darkMode: 'class'`) plus CSS variables in `index.css`.

## Jalali (Shamsi) dates

`src/utils/jalali.ts` wraps `jalaali-js` so the rest of the app never touches the library directly:

- `formatJalaliDate(date)` — full string for the Today header, e.g. `"امروز، ۲۹ خرداد ۱۴۰۵"`.
- `formatJalaliCompact(date)` — short row label for the Calendar tab, e.g. `"جمعه ۲۹ خرداد"`.
- `formatJalaliMonthYear(date)` — toolbar label, e.g. `"خرداد ۱۴۰۵"`.

`App.tsx` always computes "today" from `new Date()`, so the app shows the real current date — verified against ۲۹ خرداد ۱۴۰۵ (Friday, June 19, 2026).

## Notes on fidelity to the reference image

- Flat colors, no shadows, fully rounded cards (`rounded-2xl`/`rounded-3xl`).
- Icon bubble, title, description, and duration pill layout/spacing mirror the original.
- Dashed connector + dot timeline on the left (Today tab), matching the reference.
- RTL layout throughout (`dir="rtl"`) since all content is in Farsi.

## What's next (placeholders)

Goals, Focus Timer, Statistics, Notes, Resources, and Settings tabs currently show a "به‌زودی اضافه می‌شود" placeholder in `App.tsx`. Each can be built the same way Calendar was: a new component in `src/components/`, wired into the `activeNav === '...'` branch in `App.tsx`.
