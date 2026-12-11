// Comprueba la sintaxis de todos los .js del repositorio con `node --check`, sin dependencias.
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';

const IGNORAR = new Set(['node_modules', '.git', 'vendor']);
const archivos = [];
(function recorrer(dir) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (IGNORAR.has(e.name)) continue;
    const ruta = join(dir, e.name);
    if (e.isDirectory()) recorrer(ruta);
    else if (e.name.endsWith('.js')) archivos.push(ruta);
  }
})('.');

let fallos = 0;
for (const f of archivos) {
  try {
    execFileSync(process.execPath, ['--check', f], { stdio: 'pipe' });
  } catch (e) {
    fallos++;
    console.error(`✗ ${f}\n${e.stderr}`);
  }
}
console.log(`${archivos.length - fallos}/${archivos.length} archivos JS con sintaxis válida`);
process.exit(fallos ? 1 : 0);
