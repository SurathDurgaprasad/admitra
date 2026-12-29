import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { scanProjectTelugu } from '../scripts/native-review.js';
import { ROOT } from './helpers.js';

test('every Telugu string in source, tests and sample briefs is listed in NATIVE_REVIEW.md', () => {
  const md = fs.readFileSync(path.join(ROOT, 'NATIVE_REVIEW.md'), 'utf8');
  const found = scanProjectTelugu(ROOT);
  assert.ok(found.length > 20);
  const missing = found.filter((f) => !md.includes(f.text));
  assert.deepEqual(missing.map((m) => `${m.file}: ${m.text}`), []);
});

test('NATIVE_REVIEW.md marks strings as needing native-speaker review', () => {
  const md = fs.readFileSync(path.join(ROOT, 'NATIVE_REVIEW.md'), 'utf8');
  assert.match(md, /needs native-speaker review/);
});

test('every listed string has an intended English meaning recorded', () => {
  const md = fs.readFileSync(path.join(ROOT, 'NATIVE_REVIEW.md'), 'utf8');
  assert.doesNotMatch(md, /meaning not recorded/);
});
