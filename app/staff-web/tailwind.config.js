const semantic = name => `rgb(var(--cm-${name}) / <alpha-value>)`;

export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        brand: { DEFAULT: semantic('brand'), dark: semantic('brand-hover') },
        gold: { DEFAULT: semantic('gold'), hover: semantic('gold-hover') },
        ink: semantic('ink'),
        muted: semantic('muted'),
        line: semantic('line'),
        canvas: semantic('canvas'),
        surface: semantic('surface-2'),
        navy: { DEFAULT: '#181b25', active: '#2b303d', line: '#343847', text: '#b5bac6', accent: '#f5bc42' },
        sidebar: { active: '#2c303e', icon: '#a9afbc', text: '#b9beca' },
        danger: { DEFAULT: semantic('danger'), soft: semantic('danger-soft') },
        success: { DEFAULT: semantic('success'), soft: semantic('success-soft') },
        warning: { DEFAULT: semantic('warning'), soft: semantic('warning-soft') },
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
