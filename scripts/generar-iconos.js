// Genera app/iconos/iconos.svg (sprite de <symbol>) a partir de lucide-static (ISC) con versión fija.
// Uso: node scripts/generar-iconos.js <ruta a lucide-static/package>
// Los iconos se copian al repositorio: en ejecución no hay CDN ni dependencia.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export const ICONOS = [
  'house', 'trophy', 'calendar-days', 'chart-column', 'wallet', 'book-open', 'sun', 'moon', 'lock', 'chevron-right',
  'chevron-left', 'arrow-up', 'arrow-down', 'users', 'flame', 'target', 'scale', 'info', 'clock', 'shield-check',
  'hourglass', 'medal', 'trending-up', 'crown', 'utensils', 'receipt', 'equal', 'arrow-left-right', 'circle-check',
  'circle-alert', 'minus', 'download', 'user-cog', 'list-ordered', 'zap', 'log-out', 'clipboard-paste', 'pencil',
  'key-round', 'user-x', 'user-check', 'history', 'plus', 'trash-2', 'smartphone', 'check',
];

const base = process.argv[2];
if (!base) throw new Error('Indica la ruta del paquete lucide-static');
const version = JSON.parse(readFileSync(join(base, 'package.json'), 'utf8')).version;
const simbolos = ICONOS.map((id) => {
  const svg = readFileSync(join(base, 'icons', `${id}.svg`), 'utf8');
  const cuerpo = svg.slice(svg.indexOf('>', svg.indexOf('<svg')) + 1, svg.lastIndexOf('</svg>')).trim()
    .split('\n').map((l) => l.trim()).filter(Boolean).join('');
  return `<symbol id="i-${id}" viewBox="0 0 24 24">${cuerpo}</symbol>`;
});
writeFileSync(new URL('../app/iconos/iconos.svg', import.meta.url),
  `<svg xmlns="http://www.w3.org/2000/svg"><!-- Lucide v${version} (ISC, ver LICENSE-lucide.txt). Generado por scripts/generar-iconos.js -->\n${simbolos.join('\n')}\n</svg>\n`);
console.log(`${ICONOS.length} iconos de lucide-static ${version}`);
