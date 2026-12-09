/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        agro: {
          50: '#f2f9f4',
          100: '#dff2e4',
          200: '#bfe4ca',
          300: '#8fd0a4',
          400: '#55b577',
          500: '#2d9354',
          600: '#1b733e',
          700: '#155930',
          800: '#104425',
          900: '#0a2d18',
          950: '#051a0e',
        },
      },
      boxShadow: {
        card: '0 1px 3px rgba(10, 45, 24, 0.05), 0 4px 14px rgba(10, 45, 24, 0.04)',
        elevated: '0 10px 30px -10px rgba(10, 45, 24, 0.14)',
      },
    },
  },
  plugins: [],
}
