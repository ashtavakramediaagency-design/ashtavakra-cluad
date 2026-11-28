// Adds a content hash (?v=…) to every /assets/*.css and /assets/*.js link in the HTML pages,
// so browsers always fetch the new file after a deploy instead of a cached old copy.
// Runs automatically after `npm run css`.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const root = path.join(__dirname, '..');
const assets = fs.readdirSync(path.join(root, 'assets')).filter((f) => /\.(css|js)$/.test(f) && f !== 'tailwind.src.css');
const hash = Object.fromEntries(assets.map((f) => [f, crypto.createHash('sha1').update(fs.readFileSync(path.join(root, 'assets', f))).digest('hex').slice(0, 10)]));
const pages = [...fs.readdirSync(root).filter((f) => f.endsWith('.html')), ...fs.readdirSync(path.join(root, 'admin')).filter((f) => f.endsWith('.html')).map((f) => 'admin/' + f)];

let changed = 0;
for (const page of pages) {
  const file = path.join(root, page);
  const before = fs.readFileSync(file, 'utf8');
  const after = before.replace(/\/assets\/([\w.-]+\.(?:css|js))(\?v=[\w]+)?"/g, (m, name) => (hash[name] ? `/assets/${name}?v=${hash[name]}"` : m));
  if (after !== before) { fs.writeFileSync(file, after); changed++; }
}
console.log(`stamped ${assets.length} assets in ${changed} page(s)`);
