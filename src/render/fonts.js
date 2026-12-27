// Font choice (documented in README "Fonts and Telugu shaping"):
//  - Display: Anek Telugu (SIL OFL), heavy condensed shapes that read like hand-painted shop boards.
//  - Body: Noto Sans Telugu (SIL OFL), broad conjunct coverage.
//  Both ship as local npm packages (@fontsource/*) and are copied next to every output, so
//  rendering does not depend on what is installed. Windows Telugu fonts (Nirmala UI, Gautami)
//  are the fallback. Chromium's HarfBuzz shaper handles conjuncts; Pillow is never used for text.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

export const FONT_STACK = {
  display: "'Anek Telugu', 'Noto Sans Telugu', 'Nirmala UI', 'Gautami', sans-serif",
  body: "'Noto Sans Telugu', 'Nirmala UI', 'Gautami', sans-serif",
};

const RANGES = {
  telugu: 'U+0951-0952, U+0964-0965, U+0C00-0C7F, U+1CDA, U+1CF2, U+200C-200D, U+25CC',
  latin: 'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD',
  'latin-ext': 'U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C0, U+2113, U+2C60-2C7F, U+A720-A7FF',
};

const FACES = [
  { family: 'Anek Telugu', pkg: '@fontsource/anek-telugu', prefix: 'anek-telugu', weights: [600, 800], subsets: ['telugu', 'latin'] },
  { family: 'Noto Sans Telugu', pkg: '@fontsource/noto-sans-telugu', prefix: 'noto-sans-telugu', weights: [400, 700], subsets: ['telugu', 'latin', 'latin-ext'] },
];

export function fontFiles() {
  const out = [];
  for (const f of FACES) {
    const dir = path.join(path.dirname(require.resolve(`${f.pkg}/package.json`)), 'files');
    for (const w of f.weights) for (const s of f.subsets) {
      const file = `${f.prefix}-${s}-${w}-normal.woff2`;
      out.push({ family: f.family, weight: w, subset: s, file, source: path.join(dir, file) });
    }
  }
  return out;
}

export function fontFaceCss(base) {
  return fontFiles()
    .map((f) => `@font-face { font-family: '${f.family}'; font-style: normal; font-weight: ${f.weight}; font-display: block; src: url('${base}/${f.file}') format('woff2'); unicode-range: ${RANGES[f.subset]}; }`)
    .join('\n');
}

const NOTICE = `Fonts in this folder are licensed under the SIL Open Font License 1.1 (https://openfontlicense.org):
- Anek Telugu (c) The Anek Project Authors, packaged by @fontsource/anek-telugu
- Noto Sans Telugu (c) Google LLC / The Noto Project Authors, packaged by @fontsource/noto-sans-telugu
They are copied here so the HTML posters and storyboard render the same on any machine.
`;

export function copyFonts(destDir) {
  fs.mkdirSync(destDir, { recursive: true });
  for (const f of fontFiles()) fs.copyFileSync(f.source, path.join(destDir, f.file));
  fs.writeFileSync(path.join(destDir, 'OFL-NOTICE.txt'), NOTICE);
  return destDir;
}
