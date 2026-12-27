/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        paper: {
          DEFAULT: 'rgb(var(--c-paper) / <alpha-value>)',
          sidebar: 'rgb(var(--c-paper-sidebar) / <alpha-value>)',
          card: 'rgb(var(--c-paper-card) / <alpha-value>)',
          raised: 'rgb(var(--c-paper-raised) / <alpha-value>)',
          hover: 'rgb(var(--c-paper-hover) / <alpha-value>)',
        },
        ink: {
          DEFAULT: 'rgb(var(--c-ink) / <alpha-value>)',
          secondary: 'rgb(var(--c-ink-secondary) / <alpha-value>)',
          muted: 'rgb(var(--c-ink-muted) / <alpha-value>)',
        },
        accent: {
          DEFAULT: 'rgb(var(--c-accent) / <alpha-value>)',
          hover: 'rgb(var(--c-accent-hover) / <alpha-value>)',
          soft: 'rgb(var(--c-accent-soft) / <alpha-value>)',
          fg: 'rgb(var(--c-accent-fg) / <alpha-value>)',
        },
        pop: {
          DEFAULT: 'rgb(var(--c-pop) / <alpha-value>)',
          soft: 'rgb(var(--c-pop-soft) / <alpha-value>)',
        },
        semantic: {
          correct: 'rgb(var(--c-correct) / <alpha-value>)',
          'correct-soft': 'rgb(var(--c-correct-soft) / <alpha-value>)',
          wrong: 'rgb(var(--c-wrong) / <alpha-value>)',
          'wrong-soft': 'rgb(var(--c-wrong-soft) / <alpha-value>)',
          flag: 'rgb(var(--c-flag) / <alpha-value>)',
          'flag-soft': 'rgb(var(--c-flag-soft) / <alpha-value>)',
        },
      },
      fontFamily: {
        sans: ['"Be Vietnam Pro"', 'system-ui', '-apple-system', 'sans-serif'],
        display: ['"Plus Jakarta Sans"', '"Be Vietnam Pro"', 'system-ui', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      boxShadow: {
        paper: 'var(--shadow-paper)',
        float: 'var(--shadow-float)',
      },
      transitionTimingFunction: {
        out: 'cubic-bezier(0.22, 1, 0.36, 1)',
      },
    },
  },
  plugins: [],
};
