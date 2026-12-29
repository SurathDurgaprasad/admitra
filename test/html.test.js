import { test } from 'node:test';
import assert from 'node:assert/strict';
import { posterHtml, frameSvg, storyboardHtml, POSTER_SIZES } from '../src/render/html.js';
import { FONT_STACK, fontFaceCss } from '../src/render/fonts.js';
import { generateAd } from '../src/generate.js';
import { loadBrief } from '../src/brief.js';
import { EXAMPLE_BRIEF } from './helpers.js';

const ad = await generateAd(loadBrief(EXAMPLE_BRIEF));

test('poster sizes are 1080x1080, 1080x1920 and 1200x628', () => {
  assert.deepEqual(POSTER_SIZES.map((s) => `${s.width}x${s.height}`), ['1080x1080', '1080x1920', '1200x628']);
});

test('font stack prefers bundled Telugu fonts and falls back to Windows Telugu fonts', () => {
  assert.match(FONT_STACK.display, /Anek Telugu.*Noto Sans Telugu.*Nirmala UI.*Gautami/);
  const css = fontFaceCss('../assets/fonts');
  assert.match(css, /@font-face/);
  assert.match(css, /noto-sans-telugu-telugu-400-normal\.woff2/);
  assert.match(css, /U\+0C00-0C7F/);
});

test('poster HTML is sized exactly and carries the Telugu headline, phone and review tag', () => {
  for (const size of POSTER_SIZES) {
    const html = posterHtml(ad, size, { fontBase: '../assets/fonts' });
    assert.ok(html.includes(`width: ${size.width}px`) && html.includes(`height: ${size.height}px`));
    assert.ok(html.includes(ad.poster.headline.te));
    assert.ok(html.includes(ad.poster.phone));
    assert.ok(html.includes('lang="te"'));
    assert.match(html, /native review/i);
  }
});

test('poster draft tag can be turned off', () => {
  const html = posterHtml(ad, POSTER_SIZES[0], { fontBase: '.', draftTag: false });
  assert.doesNotMatch(html, /class="draft"/);
});

test('scene frame SVG is a 9:16 thumbnail with escaped Telugu on-screen text', () => {
  const svg = frameSvg(ad.script.scenes[2], ad, { fontBase: '../assets/fonts' });
  assert.ok(svg.startsWith('<svg'));
  assert.match(svg, /viewBox="0 0 360 640"/);
  assert.ok(svg.includes('ఉచితం'));
  assert.ok(svg.includes('4.5s'));
  const tricky = frameSvg({ ...ad.script.scenes[0], onscreen: { te: 'అ & <b>', en: 'x' } }, ad, { fontBase: '.' });
  assert.ok(tricky.includes('&amp; &lt;b&gt;'));
});

test('storyboard page lists every scene with timing, Telugu VO and English meaning', () => {
  const html = storyboardHtml(ad, { frameExt: 'png' });
  for (const s of ad.script.scenes) {
    assert.ok(html.includes(s.voiceover.te));
    assert.ok(html.includes(s.voiceover.en.replace(/'/g, '&#39;')));
    assert.ok(html.includes(`frame-${String(s.index + 1).padStart(2, '0')}.png`));
  }
  assert.ok(html.includes('30s'));
});

test('English-only briefs do not print the same English line twice on the poster', async () => {
  const { fixture } = await import('./helpers.js');
  const enAd = await generateAd(loadBrief(fixture('chinni-mobile.json')));
  const html = posterHtml(enAd, POSTER_SIZES[0], { fontBase: '.' });
  assert.doesNotMatch(html, /class="shop-en"/);
  assert.doesNotMatch(html, /class="offer-en"/);
});
