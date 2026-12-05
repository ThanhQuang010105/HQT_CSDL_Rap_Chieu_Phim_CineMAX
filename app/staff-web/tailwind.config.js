export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      // Bảng màu lấy từ giao diện mẫu trong BaoCaoMau_2
      colors: {
        brand: { DEFAULT: '#234fbb', dark: '#1c3f98' },
        ink: '#18253b',
        muted: '#596980',
        line: '#dee4ec',
        canvas: '#f5f7fa',
        navy: { DEFAULT: '#111d32', active: '#263c62', line: '#314058', text: '#aebbd0', accent: '#90aeff' },
        danger: { DEFAULT: '#b42336', soft: '#fcecef' },
      },
      fontFamily: {
        sans: ['"Be Vietnam Pro"', '"Segoe UI"', 'system-ui', '-apple-system', '"Helvetica Neue"', 'Arial', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
