// Writes a complete ad kit to disk and (optionally) renders PNGs through Chromium.
import fs from 'node:fs';
import path from 'node:path';
import { copyFonts } from './render/fonts.js';
import { POSTER_SIZES, posterHtml, frameSvg, frameName, storyboardHtml, indexHtml } from './render/html.js';
import { launchBrowser, screenshotFile, fontCheck as runFontCheck } from './render/browser.js';
import { collectReviewItems, toCsv, reviewHtml } from './review.js';
import { REVIEW_STATUS } from './generate.js';

const fmt = (n) => `${Number.isInteger(n) ? n : n.toFixed(1)}s`;
const mdCell = (s) => String(s).replace(/\|/g, '\\|').replace(/\n/g, '<br>');

export function scriptMarkdown(ad) {
  const rows = ad.script.scenes.map((s) => `| ${s.index + 1} | ${fmt(s.startSec)} to ${fmt(s.endSec)} | ${fmt(s.durationSec)} | ${mdCell(s.visual)} | ${mdCell(s.voiceover.te)}<br>_${mdCell(s.voiceover.en)}_ | ${mdCell(s.onscreen.te)}<br>_${mdCell(s.onscreen.en)}_ | ${REVIEW_STATUS} |`);
  return `# Ad script: ${ad.meta.businessName}

Length: ${ad.meta.lengthSeconds}s, tone: ${ad.meta.tone}, copy engine: ${ad.meta.provider}.
Total: ${ad.script.totalSec}s across ${ad.script.scenes.length} scenes (timings add up to the requested length).

> Every Telugu line is flagged **${REVIEW_STATUS}**. Approve lines in review/review.html before use.

| # | Time | Duration | Scene / visual | Voiceover (Telugu, then English meaning) | On-screen text (Telugu, then English meaning) | Review |
|---|------|----------|----------------|------------------------------------------|-----------------------------------------------|--------|
${rows.join('\n')}
${ad.warnings.length ? `\n## Warnings\n\n${ad.warnings.map((w) => `- ${w}`).join('\n')}\n` : ''}`;
}

export function captionsMarkdown(ad) {
  const block = (title, c) => `## ${title}\n\nStatus: ${REVIEW_STATUS}\n\n### Telugu\n\n${c.te}\n\n${c.hashtags.join(' ')}\n\n### English meaning\n\n${c.en}\n\n${c.hashtags.join(' ')}\n`;
  return `# Social captions: ${ad.meta.businessName}\n\n${block('Instagram', ad.captions.instagram)}\n${block('Facebook', ad.captions.facebook)}`;
}

export function whatsappMarkdown(ad) {
  return `# WhatsApp broadcast lines: ${ad.meta.businessName}\n\nStatus of every line: ${REVIEW_STATUS}. Send only to customers who opted in.\n\n${ad.whatsapp
    .map((w, i) => `## Variant ${i + 1}\n\n${w.te}\n\nEnglish meaning: ${w.en}\n`)
    .join('\n')}`;
}

export async function writeOutputs(ad, outDir, { render = true, draftTag = true, browser: sharedBrowser } = {}) {
  const dir = path.resolve(outDir);
  const files = [];
  const write = (rel, content) => {
    const p = path.join(dir, rel);
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, content);
    files.push(rel.replace(/\\/g, '/'));
    return p;
  };
  copyFonts(path.join(dir, 'assets', 'fonts'));

  write('ad.json', JSON.stringify(ad, null, 2) + '\n');
  write('script.md', scriptMarkdown(ad));
  write('captions.md', captionsMarkdown(ad));
  write('whatsapp.md', whatsappMarkdown(ad));
  const items = collectReviewItems(ad);
  write('review/review.csv', toCsv(items));
  write('review/review.html', reviewHtml(ad, items));
  const svgs = ad.script.scenes.map((s) => write(`storyboard/${frameName(s, 'svg')}`, frameSvg(s, ad)));
  const posterFiles = POSTER_SIZES.map((size) => ({ size, html: write(`posters/poster-${size.width}x${size.height}.html`, posterHtml(ad, size, { draftTag })) }));

  let check = null;
  if (render) {
    const browser = sharedBrowser || (await launchBrowser());
    try {
      const headlineFits = [];
      for (const { size, html } of posterFiles) {
        const png = html.replace(/\.html$/, '.png');
        const { fit } = await screenshotFile(browser, html, png, { width: size.width, height: size.height, waitForFit: true });
        headlineFits.push(...fit.map((f) => ({ poster: `${size.width}x${size.height}`, ...f })));
        files.push(path.relative(dir, png).replace(/\\/g, '/'));
      }
      for (const svg of svgs) {
        const png = svg.replace(/\.svg$/, '.png');
        await screenshotFile(browser, svg, png, { width: 360, height: 640 });
        files.push(path.relative(dir, png).replace(/\\/g, '/'));
      }
      check = { ...(await runFontCheck(browser, posterFiles[0].html)), headlineFits };
    } finally {
      if (!sharedBrowser) await browser.close();
    }
    write('render-report.json', JSON.stringify(check, null, 2) + '\n');
  }
  const frameExt = render ? 'png' : 'svg';
  write('storyboard/storyboard.html', storyboardHtml(ad, { frameExt }));
  const posters = POSTER_SIZES.map((s) => ({ ...s, href: `posters/poster-${s.width}x${s.height}.${render ? 'png' : 'html'}` }));
  write('index.html', indexHtml(ad, { posters, frameExt, rendered: render }));
  return { outDir: dir, files, rendered: render, fontCheck: check, reviewItems: items.length };
}
