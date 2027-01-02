import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { createRequire } from 'node:module';

const ROOT = resolve(import.meta.dirname, '..');
const OUT_DIR = resolve(ROOT, 'public/icons');
mkdirSync(OUT_DIR, { recursive: true });

const html = readFileSync(resolve(ROOT, 'index.html'), 'utf8');
const match = html.match(/href="(data:image\/svg\+xml,[^"]+)"/);
if (!match) {
  throw new Error('Could not find inline SVG favicon in index.html');
}

const rawSvg = decodeURIComponent(match[1].replace(/^data:image\/svg\+xml,/, ''));

// Extract <defs> and <path> elements from the favicon SVG
const defsMatch = rawSvg.match(/<defs>[\s\S]*?<\/defs>/);
const pathsMatch = rawSvg.match(/<path[\s\S]*?\/>/g);
if (!defsMatch || !pathsMatch) {
  throw new Error('Could not extract SVG defs/paths from favicon');
}

const defs = defsMatch[0];
const paths = pathsMatch.join('');

// Build opaque square SVG (no rounded corners / transparency so iOS doesn't fill black)
function buildSquareSvg(size, scale = 1, border = false) {
  const offset = (64 * (1 - scale)) / 2;
  const transform =
    scale === 1 ? '' : ` transform="translate(${offset} ${offset}) scale(${scale})"`;
  const borderRect = border
    ? '<rect x="1" y="1" width="62" height="62" rx="0" fill="none" stroke="#3b7d5d" stroke-opacity="0.35" stroke-width="1.5"/>'
    : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="${size}" height="${size}">${defs}<rect width="64" height="64" fill="#07140d"/>${borderRect}<g${transform}>${paths}</g></svg>`;
}

const require = createRequire(import.meta.url);
let Resvg;
try {
  ({ Resvg } = require('@resvg/resvg-js'));
} catch {
  console.error(
    'Missing @resvg/resvg-js. Run with: npx --yes -p @resvg/resvg-js node scripts/generate-icons.mjs'
  );
  process.exit(1);
}

const targets = [
  { file: 'apple-touch-icon-180.png', size: 180, scale: 0.92, border: false },
  { file: 'icon-192.png', size: 192, scale: 0.92, border: false },
  { file: 'icon-512.png', size: 512, scale: 0.92, border: false },
  { file: 'icon-maskable-512.png', size: 512, scale: 0.72, border: false },
];

for (const t of targets) {
  const svg = buildSquareSvg(t.size, t.scale, t.border);
  const resvg = new Resvg(svg, {
    fitTo: { mode: 'width', value: t.size },
    background: '#07140d',
  });
  const pngData = resvg.render().asPng();
  writeFileSync(resolve(OUT_DIR, t.file), pngData);
  console.log(`Generated public/icons/${t.file} (${t.size}x${t.size}, ${pngData.length} bytes)`);
}
