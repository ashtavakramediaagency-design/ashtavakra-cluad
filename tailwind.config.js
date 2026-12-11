/** Run `npm run css` after changing classes in any HTML/JS file. */
module.exports = {
  content: ['./*.html', './admin/*.html', './assets/*.js', './admin/*.js'],
  theme: {
    extend: {
      fontFamily: {
        display: ['Sora', 'system-ui', 'sans-serif'],
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
      },
      colors: {
        ink: {
          950: 'rgb(var(--ink-950, 11 10 10) / <alpha-value>)',
          900: 'rgb(var(--ink-900, 18 17 16) / <alpha-value>)',
          800: 'rgb(var(--ink-800, 26 24 23) / <alpha-value>)',
          700: '#24211f',
          600: '#34302c',
        },
        saffron: {
          300: 'rgb(var(--accent-300, 236 201 160) / <alpha-value>)',
          400: 'rgb(var(--accent-400, 219 160 108) / <alpha-value>)',
          500: 'rgb(var(--accent-500, 200 131 74) / <alpha-value>)',
          600: 'rgb(var(--accent-600, 168 98 47) / <alpha-value>)',
        },
        gold: {
          300: 'rgb(var(--gold-300, 244 223 189) / <alpha-value>)',
          400: 'rgb(var(--gold-400, 236 198 143) / <alpha-value>)',
          500: 'rgb(var(--gold-500, 227 183 120) / <alpha-value>)',
        },
        copper: '#c8834a', charcoal: '#3a3836', ivory: '#f6f1ea',
        // admin dashboard palette (kept)
        obsidian: '#06060b', violetGlow: '#a8622f', cyanGlow: '#e3b778',
      },
    },
  },
};
