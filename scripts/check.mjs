/**
 * Project check. Parses every server file and stops on the first syntax error.
 * Run with: npm run check
 */
import { spawnSync } from 'node:child_process';
import { readdirSync, statSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const serverDir = path.join(root, 'server', 'src');

function walk(dir) {
  const out = [];
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) {
      if (entry === 'node_modules' || entry === '.data') continue;
      out.push(...walk(full));
    } else if (entry.endsWith('.js')) {
      out.push(full);
    }
  }
  return out;
}

const files = walk(serverDir);
let failed = 0;

for (const file of files) {
  const res = spawnSync(process.execPath, ['--check', file], { encoding: 'utf8' });
  if (res.status !== 0) {
    failed += 1;
    console.error(`FAIL ${path.relative(root, file)}`);
    console.error(res.stderr.split('\n').slice(0, 6).join('\n'));
  }
}

console.log(`Server syntax: ${files.length - failed}/${files.length} files pass`);
if (failed > 0) process.exit(1);
