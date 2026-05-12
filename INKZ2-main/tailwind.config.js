/** @type {import('tailwindcss').Config} */
export default {
  content: [
    './index.html',
    './src/**/*.{js,ts,jsx,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#ecfeff',
          100: '#cffafe',
          200: '#a5f3fc',
          300: '#67e8f9',
          400: '#22d3ee',
          500: '#38bdf8',
          600: '#0ea5e9',
          700: '#0284c7',
          800: '#0369a1',
          900: '#0c4a6e',
        },
        ink: {
          950: '#04070d',
          900: '#07111f',
          800: '#0d1729',
          700: '#132033',
          600: '#22324a',
          500: '#425673',
          400: '#7186a3',
          300: '#9cb0ca',
          200: '#ccd8ea',
          100: '#f4faff',
        },
      },
      fontFamily: {
        sans: ['Manrope', 'system-ui', 'sans-serif'],
        display: ['Space Grotesk', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },
      borderRadius: {
        xl: '0.875rem',
        '2xl': '1.25rem',
      },
      boxShadow: {
        glow: '0 0 28px rgba(56, 189, 248, 0.32)',
        card: '0 20px 60px rgba(2, 8, 23, 0.52)',
      },
    },
  },
  plugins: [],
}
