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
        ink: { 950: '#0b0a0a', 900: '#121110', 800: '#1a1817', 700: '#24211f', 600: '#34302c' },
        saffron: { 300: '#ecc9a0', 400: '#dba06c', 500: '#c8834a', 600: '#a8622f' },
        gold: { 300: '#f4dfbd', 400: '#ecc68f', 500: '#e3b778' },
        copper: '#c8834a', charcoal: '#3a3836', ivory: '#f6f1ea',
        // admin dashboard palette (kept)
        obsidian: '#06060b', violetGlow: '#a8622f', cyanGlow: '#e3b778',
      },
    },
  },
};
