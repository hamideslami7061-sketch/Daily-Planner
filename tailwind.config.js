/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        // Brand
        brand: {
          rose: '#fdf0ef',
          'rose-text': '#e11d3f',
        },
        // Surface colors (light/dark aware via CSS vars, see index.css)
        surface: {
          DEFAULT: 'var(--surface)',
          sidebar: 'var(--surface-sidebar)',
          card: 'var(--surface-card)',
          hover: 'var(--surface-hover)',
        },
        border: 'var(--border-color)',
        muted: 'var(--text-muted)',
        // Block category colors (from design)
        block: {
          heavy: { DEFAULT: '#9b2c33', dark: '#7a1f26', icon: '#b54a50' },
          buffer: { DEFAULT: '#6fa46f', dark: '#5c8f5c', icon: '#86b386' },
          light: { DEFAULT: '#3f6fb0', dark: '#345d96', icon: '#5a85bc' },
          dinner: { DEFAULT: '#e0922f', dark: '#c87f24', icon: '#e8a753' },
          lighter: { DEFAULT: '#7fb3df', dark: '#6a9fc9', icon: '#97c2e5' },
          vocab: { DEFAULT: '#9d8fcf', dark: '#8678bd', icon: '#b0a4d8' },
          summary: { DEFAULT: '#9aa1ab', dark: '#838a94', icon: '#aab0b9' },
        },
      },
      borderRadius: {
        xl2: '1.25rem',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
        fa: ['Vazirmatn', 'Inter', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
