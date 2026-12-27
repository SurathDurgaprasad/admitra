import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, fixture, tmpDir } from './helpers.js';

const cli = (...args) => spawnSync(process.execPath, [path.join(ROOT, 'src', 'cli.js'), ...args], { encoding: 'utf8', env: { ...process.env, ANTHROPIC_API_KEY: '' } });

test('cli generate writes outputs for a JSON brief', () => {
  const out = tmpDir();
  const r = cli('generate', '--brief', fixture('chinni-mobile.json'), '--out', out, '--no-render');
  assert.equal(r.status, 0, r.stderr);
  assert.ok(fs.existsSync(path.join(out, 'ad.json')));
  assert.match(r.stdout, /review/i);
});

test('cli validate reports problems and exits 1', () => {
  const dir = tmpDir();
  const bad = path.join(dir, 'bad.json');
  fs.writeFileSync(bad, JSON.stringify({ business_name: 'X' }));
  const r = cli('validate', '--brief', bad);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /offer is required/);
});

test('cli refuses the anthropic provider without a key', () => {
  const r = cli('generate', '--brief', fixture('chinni-mobile.json'), '--out', tmpDir(), '--no-render', '--provider', 'anthropic');
  assert.equal(r.status, 1);
  assert.match(r.stderr, /ANTHROPIC_API_KEY/);
});

test('cli prints help', () => {
  const r = cli('--help');
  assert.equal(r.status, 0);
  assert.match(r.stdout, /generate/);
});
