/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['Plus Jakarta Sans', 'Inter', 'system-ui', 'sans-serif'],
      },
      colors: {
        navy: {
          950: '#071526',
          900: '#0B1F3A',
          800: '#132D52',
          700: '#1E4072',
        },
        teal: {
          50: '#EFFCFB',
          100: '#D4F7F4',
          500: '#0D9488',
          600: '#0F766E',
          700: '#115E59',
        },
      },
      boxShadow: {
        soft: '0 4px 20px -2px rgba(11, 31, 58, 0.06), 0 2px 8px -2px rgba(11, 31, 58, 0.04)',
        card: '0 10px 30px -5px rgba(11, 31, 58, 0.08)',
      },
    },
  },
  plugins: [],
};
