#!/usr/bin/env node
// Builds the static GitHub Pages site: app/ plus the browser engine (src files listed in
// src/engine-files.js, copied to engine/), so the studio writes template ads with no backend.
//   node scripts/build-pages.js [outDir]      (default: _site)
// When ADMITRA_API_BASE is set (for example your Render URL, https://admitra.onrender.com), config.js points the page at it,
// and visitors with their own Claude key get Claude-written copy from that API.
// Plain Node, no packages, so the Pages workflow needs no npm install.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ENGINE_FILES } from '../src/engine-files.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export function buildPages(outDir = path.join(ROOT, '_site'), { apiBase = process.env.ADMITRA_API_BASE || '' } = {}) {
  const base = String(apiBase).trim().replace(/\/+$/, '');
  if (base && !/^https:\/\/[A-Za-z0-9.-]+(:\d+)?(\/[\w./-]*)?$/.test(base)) throw new Error(`ADMITRA_API_BASE must be an https address, got "${base}"`);
  fs.rmSync(outDir, { recursive: true, force: true });
  fs.cpSync(path.join(ROOT, 'app'), outDir, { recursive: true, filter: (src) => !path.basename(src).startsWith('_') });
  for (const rel of ENGINE_FILES) {
    const to = path.join(outDir, 'engine', rel);
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.copyFileSync(path.join(ROOT, 'src', rel), to);
  }
  if (base) {
    fs.writeFileSync(path.join(outDir, 'config.js'), `// Written by scripts/build-pages.js from ADMITRA_API_BASE.\nwindow.ADMITRA_CONFIG = { apiBase: ${JSON.stringify(base)} };\n`);
  }
  fs.writeFileSync(path.join(outDir, '.nojekyll'), '');
  return { outDir, apiBase: base, files: ENGINE_FILES.length };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  try {
    const r = buildPages(process.argv[2] ? path.resolve(process.argv[2]) : undefined);
    console.log(`Built ${r.outDir} (${r.files} engine files${r.apiBase ? `, API at ${r.apiBase}` : ', template mode in the browser'})`);
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
}
