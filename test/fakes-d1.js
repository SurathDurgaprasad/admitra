// A tiny stand-in for a Cloudflare D1 binding over node:sqlite (Node 22.5+), so the hosted
// studio's real SQL (migrations/0001_init.sql) runs in tests. Returns null when node:sqlite is missing.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './helpers.js';

export async function openFakeD1() {
  let DatabaseSync;
  try {
    ({ DatabaseSync } = await import('node:sqlite'));
  } catch {
    return null;
  }
  const db = new DatabaseSync(':memory:');
  for (const f of fs.readdirSync(path.join(ROOT, 'migrations')).filter((n) => n.endsWith('.sql')).sort()) {
    db.exec(fs.readFileSync(path.join(ROOT, 'migrations', f), 'utf8'));
  }
  const d1 = {
    raw: db,
    prepare(sql) {
      const stmt = db.prepare(sql);
      const bound = (args) => ({
        async first() { return stmt.get(...args) ?? null; },
        async run() { stmt.run(...args); return { success: true }; },
        async all() { return { results: stmt.all(...args) }; },
      });
      return { bind: (...args) => bound(args), ...bound([]) };
    },
  };
  return d1;
}
