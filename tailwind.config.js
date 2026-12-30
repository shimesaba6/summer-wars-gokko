/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        oz: {
          magenta: '#e62e8a',
          pink: '#ff4fa3',
          deep: '#b51768',
          surface: '#f4f6f9',
          chrome: '#dfe5ee',
          ink: '#14171f',
          desktop: '#1b2944',
        },
      },
      fontFamily: {
        sans: [
          '"Noto Sans JP"',
          '"Hiragino Kaku Gothic ProN"',
          '"Meiryo"',
          'system-ui',
          'sans-serif',
        ],
        timer: [
          '"Barlow Semi Condensed"',
          '"Roboto Condensed"',
          '"Arial Narrow"',
          '"Helvetica Neue"',
          'sans-serif',
        ],
        mono: [
          '"JetBrains Mono"',
          'Consolas',
          'ui-monospace',
          'monospace',
        ],
      },
    },
  },
  plugins: [],
};
