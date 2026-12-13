/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#171717',
        muted: '#737373',
        surface: '#FFFFFF',
        canvas: '#F7F7F5',
        line: '#EAEAEA',
        brand: { DEFAULT: '#6D5DFB', hover: '#5746E8', soft: '#EEECFF' },
        success: '#16865B',
        danger: '#DC4141',
        warn: '#E99A24',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
        display: ['Manrope', 'Inter', 'system-ui', 'sans-serif'],
      },
      spacing: { 18: '4.5rem', 22: '5.5rem' },
      maxWidth: { page: '1440px' },
      borderRadius: { xl2: '1.25rem' },
      boxShadow: {
        card: '0 1px 2px rgba(23,23,23,0.04)',
        lift: '0 12px 32px -12px rgba(23,23,23,0.18)',
        drawer: '0 0 40px rgba(23,23,23,0.12)',
      },
      keyframes: {
        'fade-up': { '0%': { opacity: 0, transform: 'translateY(8px)' }, '100%': { opacity: 1, transform: 'translateY(0)' } },
        shimmer: { '100%': { transform: 'translateX(100%)' } },
        'slide-in': { '0%': { transform: 'translateX(100%)' }, '100%': { transform: 'translateX(0)' } },
      },
      animation: {
        'fade-up': 'fade-up .35s ease both',
        shimmer: 'shimmer 1.4s infinite',
        'slide-in': 'slide-in .25s ease both',
      },
      screens: { xs: '420px' },
    },
  },
  plugins: [],
};
