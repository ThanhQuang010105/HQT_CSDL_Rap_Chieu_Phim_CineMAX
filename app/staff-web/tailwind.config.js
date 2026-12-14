const charcoal = '#181b25';
const charcoalHover = '#2b303d';
const gold = '#f5bc42';

export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        brand: { DEFAULT: charcoal, dark: charcoalHover },
        gold: { DEFAULT: gold, hover: '#e9ad32' },
        ink: '#18181b',
        muted: '#64748b',
        line: '#e5e7eb',
        canvas: '#f5f6f8',
        surface: '#f0f2f5',
        navy: { DEFAULT: charcoal, active: charcoalHover, line: '#343847', text: '#b5bac6', accent: gold },
        sidebar: { active: '#2c303e', icon: '#a9afbc', text: '#b9beca' },
        danger: { DEFAULT: '#b91c1c', soft: '#fef2f2' },
      },
      fontFamily: {
        sans: ['"Be Vietnam Pro"', '"Segoe UI"', 'system-ui', '-apple-system', '"Helvetica Neue"', 'Arial', 'sans-serif'],
      },
      boxShadow: {
        panel: '0 1px 2px #181b2508, 0 6px 20px #181b250a',
      },
    },
  },
  plugins: [],
};
