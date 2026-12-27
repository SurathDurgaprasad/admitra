import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { writeOutputs } from '../src/pipeline.js';
import { generateAd } from '../src/generate.js';
import { loadBrief } from '../src/brief.js';
import { EXAMPLE_BRIEF, fixture, tmpDir } from './helpers.js';

function pngSize(file) {
  const b = fs.readFileSync(file);
  assert.equal(b.toString('latin1', 1, 4), 'PNG');
  return { width: b.readUInt32BE(16), height: b.readUInt32BE(20) };
}

test('writes every output file without rendering when render=false', async () => {
  const ad = await generateAd(loadBrief(fixture('harivillu-sarees.yaml')));
  const out = tmpDir();
  const res = await writeOutputs(ad, out, { render: false });
  const expect = ['ad.json', 'script.md', 'captions.md', 'whatsapp.md', 'index.html', 'storyboard/storyboard.html', 'storyboard/frame-01.svg',
    'posters/poster-1080x1080.html', 'posters/poster-1080x1920.html', 'posters/poster-1200x628.html', 'review/review.csv', 'review/review.html',
    'assets/fonts/noto-sans-telugu-telugu-400-normal.woff2', 'assets/fonts/OFL-NOTICE.txt'];
  for (const f of expect) assert.ok(fs.existsSync(path.join(out, f)), `missing ${f}`);
  assert.equal(fs.readdirSync(path.join(out, 'storyboard')).filter((f) => f.endsWith('.svg')).length, ad.script.scenes.length);
  assert.equal(res.rendered, false);
  const md = fs.readFileSync(path.join(out, 'script.md'), 'utf8');
  assert.match(md, /needs native-speaker review/);
  assert.match(md, /Total: 20s/);
});

test('renders poster PNGs at exact sizes and scene PNGs through Chromium, with Telugu fonts loaded', async () => {
  const ad = await generateAd(loadBrief(EXAMPLE_BRIEF));
  const out = tmpDir();
  const res = await writeOutputs(ad, out, { render: true });
  assert.equal(res.rendered, true);
  assert.deepEqual(pngSize(path.join(out, 'posters/poster-1080x1080.png')), { width: 1080, height: 1080 });
  assert.deepEqual(pngSize(path.join(out, 'posters/poster-1080x1920.png')), { width: 1080, height: 1920 });
  assert.deepEqual(pngSize(path.join(out, 'posters/poster-1200x628.png')), { width: 1200, height: 628 });
  assert.deepEqual(pngSize(path.join(out, 'storyboard/frame-01.png')), { width: 360, height: 640 });
  assert.equal(res.fontCheck.teluguFontLoaded, true);
  // Correct shaping makes a conjunct (క + ్ + ష = క్ష) narrower than its parts drawn separately.
  assert.ok(res.fontCheck.shaping.cluster < res.fontCheck.shaping.separate * 0.9, JSON.stringify(res.fontCheck.shaping));
  assert.ok(res.fontCheck.headlineFits.every((x) => x.fits), JSON.stringify(res.fontCheck.headlineFits));
});
