import fs from 'node:fs'
import { buildSync } from 'esbuild'
const read = (name) => fs.readFileSync(name, 'utf8')
const uri = (name) =>
  'data:' +
  {
    bin: 'application/octet-stream',
    mp3: 'audio/mpeg',
    webp: 'image/webp',
    woff2: 'font/woff2',
    svg: 'image/svg+xml',
    png: 'image/png',
  }[name.split('.').pop()] +
  ';base64,' +
  fs.readFileSync((name === 'apple-touch-icon.png' ? 'site/' : 'art/') + name).toString('base64')
const assets = Object.fromEntries(
  fs
    .readdirSync('art')
    .sort()
    .filter((n) => /\.(webp|mp3|bin)$/.test(n))
    .map((n) => [n.split('.')[0], uri(n)]),
)
const script = buildSync({
  entryPoints: ['src/main.js'],
  bundle: true,
  write: false,
  format: 'iife',
  legalComments: 'none',
  minify: true,
  target: 'es2020',
}).outputFiles[0].text
const notices = [
  read('LICENSE'),
  ...fs
    .readdirSync('licenses')
    .sort()
    .map((n) => read('licenses/' + n)),
]
  .join('\n')
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')
let html = read('src/index.html')
  .replace('%styles%', () => read('src/style.css'))
  .replace(/%asset\((.*?)\)%/g, (placeholder, name) => uri(name))
  .replace('%notices%', () => notices)
html = html.replace('%code%', () =>
  ('const MEDIA=' + JSON.stringify(assets) + ';' + script).replace(/<\/script/gi, '<\\/script'),
)
fs.writeFileSync('index.html', html)
console.log((html.length / 1048576).toFixed(2) + ' MiB standalone build')
