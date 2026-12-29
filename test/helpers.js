import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const fixture = (name) => path.join(ROOT, 'test', 'fixtures', name);
export const EXAMPLE_BRIEF = path.join(ROOT, 'examples', 'vennela-tiffins.yaml');
export function tmpDir(prefix = 'admitra-') {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}
export function rawBrief(overrides = {}) {
  return {
    business_name: 'Test Kirana',
    offer: 'Fresh vegetables delivered daily',
    audience: 'Nearby households',
    tone: 'friendly',
    length_seconds: 20,
    call_to_action: 'Call to order',
    phone: '+91 90000 00099',
    facts: ['Open till 9 PM'],
    ...overrides,
  };
}
