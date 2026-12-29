#!/usr/bin/env node
// admitra command line: generate | validate | serve | studio
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadBrief, BriefError } from './brief.js';
import { generateAd } from './generate.js';
import { writeOutputs } from './pipeline.js';
import { getProvider } from './providers/index.js';
import { FactGuardError } from './factGuard.js';

const HELP = `admitra: Telugu ad studio for small local businesses

Usage:
  node src/cli.js generate --brief <brief.yaml|json> [--out <dir>] [--provider template|anthropic] [--no-render] [--strict] [--no-draft-tag]
  node src/cli.js validate --brief <file>
  node src/cli.js serve [--port 3000] [--out outputs] [--host 127.0.0.1]
  node src/cli.js studio [--port 7860] [--host 127.0.0.1]

Options:
  --provider    template (default, deterministic) or anthropic (needs ANTHROPIC_API_KEY)
  --no-render   skip Chromium; writes HTML/SVG only
  --strict      fail instead of falling back to the template engine when LLM copy breaks the fact guard
  --no-draft-tag  leave the "needs native review" tag off the posters (only after review)
  --host        address for serve (default 127.0.0.1). The form has no login: use 0.0.0.0 only inside a
                container whose port is published to localhost (see Dockerfile.kit)

Commands:
  serve         local web form that writes the full kit (PNG posters included) to --out
  studio        the hosted studio page and API (app/ + /api/*), as on the Hugging Face Space.
                Visitors bring their own Claude key; nothing is written to disk. Port defaults to $PORT or 7860
`;

function parse(argv) {
  const [cmd, ...rest] = argv;
  const opts = { _: cmd };
  for (let i = 0; i < rest.length; i++) {
    const a = rest[i];
    if (a === '--help' || a === '-h') opts.help = true;
    else if (a.startsWith('--no-')) opts[a.slice(5)] = false;
    else if (a.startsWith('--')) {
      const next = rest[i + 1];
      if (next === undefined || next.startsWith('--')) opts[a.slice(2)] = true;
      else { opts[a.slice(2)] = next; i++; }
    }
  }
  return opts;
}

async function main(argv) {
  const opts = parse(argv);
  if (!opts._ || opts._ === '--help' || opts._ === '-h' || opts.help) { process.stdout.write(HELP); return 0; }
  if (opts._ === 'validate' || opts._ === 'generate') {
    if (!opts.brief || opts.brief === true) throw new BriefError(['--brief <file> is required']);
    const brief = loadBrief(opts.brief);
    if (opts._ === 'validate') { console.log(`Brief OK: ${brief.businessName.en}, ${brief.lengthSeconds}s, ${brief.facts.length} facts.`); return 0; }
    const provider = getProvider({ name: typeof opts.provider === 'string' ? opts.provider : undefined });
    const ad = await generateAd(brief, { provider, strict: Boolean(opts.strict) });
    const slug = brief.businessName.en.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const out = typeof opts.out === 'string' ? opts.out : path.join('outputs', slug);
    const res = await writeOutputs(ad, out, { render: opts.render !== false, draftTag: opts['draft-tag'] !== false });
    console.log(`Generated ${ad.script.scenes.length} scenes (${ad.script.totalSec}s) with the ${ad.meta.provider} engine into ${res.outDir}`);
    console.log(`Open ${path.join(res.outDir, 'index.html')}`);
    console.log(`${res.reviewItems} Telugu lines need native-speaker review: ${path.join(res.outDir, 'review', 'review.html')}`);
    if (res.fontCheck) console.log(`Telugu font loaded in Chromium: ${res.fontCheck.teluguFontLoaded ? 'yes' : 'NO'} (${res.fontCheck.loadedTeluguFaces.join(', ')})`);
    for (const w of ad.warnings) console.warn(`Warning: ${w}`);
    return 0;
  }
  if (opts._ === 'serve') {
    const { createStudioServer } = await import('./server.js');
    const port = Number(opts.port) || 3000;
    const server = createStudioServer({ outputRoot: path.resolve(typeof opts.out === 'string' ? opts.out : 'outputs') });
    const host = typeof opts.host === 'string' ? opts.host : '127.0.0.1';
    await new Promise((r) => server.listen(port, host, r));
    console.log(`Admitra studio on http://${host}:${port} (Ctrl+C to stop)`);
    const stop = () => server.close(() => process.exit(0));
    process.on('SIGINT', stop);
    process.on('SIGTERM', stop);
    return null;
  }
  if (opts._ === 'studio') {
    const { createHostedServer } = await import('./hosted/node-server.js');
    const port = Number(opts.port) || Number(process.env.PORT) || 7860;
    const host = typeof opts.host === 'string' ? opts.host : '127.0.0.1';
    const server = createHostedServer();
    await new Promise((r) => server.listen(port, host, r));
    console.log(`AdMitra hosted studio on http://${host === '0.0.0.0' ? 'localhost' : host}:${port} (Ctrl+C to stop)`);
    const stop = () => server.close(() => process.exit(0));
    process.on('SIGINT', stop);
    process.on('SIGTERM', stop);
    return null;
  }
  process.stderr.write(`Unknown command "${opts._}"\n\n${HELP}`);
  return 1;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  main(process.argv.slice(2)).then(
    (code) => { if (code !== null) process.exitCode = code; },
    (err) => {
      const known = err instanceof BriefError || err instanceof FactGuardError || /ANTHROPIC_API_KEY|Unknown provider|ENOENT/.test(err.message);
      process.stderr.write(`Error: ${err.message}\n`);
      if (!known) process.stderr.write(`${err.stack}\n`);
      process.exitCode = 1;
    },
  );
}

export { main, parse };
