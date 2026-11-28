/** Run `npm run css` after changing classes in the HTML files. */
module.exports = {
  content: ['./index.html', './admin/index.html'],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Space Grotesk"', 'sans-serif'],
        sans: ['"Plus Jakarta Sans"', 'sans-serif'],
      },
      colors: { obsidian: '#06060b', violetGlow: '#7c3aed', cyanGlow: '#06b6d4' },
    },
  },
};
