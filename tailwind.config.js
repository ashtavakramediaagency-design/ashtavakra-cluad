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
        ink: { 950: '#07070b', 900: '#0c0c13', 800: '#13131d', 700: '#1c1c2a', 600: '#2a2a3c' },
        saffron: { 300: '#fdba74', 400: '#fb923c', 500: '#f97316', 600: '#ea580c' },
        gold: { 300: '#fde68a', 400: '#fcd34d', 500: '#f5b829' },
        copper: '#c2703d',
        // admin dashboard palette (kept)
        obsidian: '#06060b', violetGlow: '#7c3aed', cyanGlow: '#06b6d4',
      },
    },
  },
};
