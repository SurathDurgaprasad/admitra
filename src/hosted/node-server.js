// The hosted studio on plain Node: serves the studio page (app/), the browser engine (engine/*.js,
// from src/), and the API (/api/*, src/hosted/api.js). This is what the Docker image and the
// Render web service run:  node src/cli.js studio --port $PORT --host 0.0.0.0
// No accounts, nothing written to disk. Visitors bring their own Claude key (see api.js).
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import { fileURLToPath } from 'node:url';
import { createHostedApi } from './api.js';
import { ENGINE_FILES } from '../engine-files.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const APP = path.join(ROOT, 'app');
const SRC = path.join(ROOT, 'src');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8' };
const SECURITY = { 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer' };
const MAX_BODY = 64 * 1024;

/** Maps a URL path to a file the studio may serve, or null. */
export function staticFile(urlPath) {
  let p;
  try { p = decodeURIComponent(urlPath); } catch { return null; }
  if (p.includes('\0')) return null;
  if (p.startsWith('/engine/')) {
    const rel = p.slice('/engine/'.length);
    return ENGINE_FILES.includes(rel) ? path.join(SRC, rel) : null;
  }
  if (p === '/' || p.endsWith('/')) p += 'index.html';
  const file = path.resolve(APP, '.' + p);
  if (!file.startsWith(APP + path.sep) || path.basename(file).startsWith('_')) return null;
  return fs.existsSync(file) && fs.statSync(file).isFile() ? file : null;
}

async function toRequest(req, base) {
  const chunks = [];
  let size = 0;
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    for await (const c of req) {
      size += c.length;
      if (size > MAX_BODY) return null;
      chunks.push(c);
    }
  }
  const headers = new Headers();
  for (const [k, v] of Object.entries(req.headers)) if (typeof v === 'string') headers.set(k, v);
  return new Request(new URL(req.url, base), { method: req.method, headers, body: chunks.length ? Buffer.concat(chunks) : undefined });
}

export function createHostedServer({ env = process.env, api } = {}) {
  const handle = api ?? createHostedApi({ env });
  return http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost');
      if (url.pathname.startsWith('/api/')) {
        const request = await toRequest(req, 'http://localhost');
        if (!request) { res.writeHead(413, { 'content-type': 'application/json' }).end('{"error":"The brief is too long."}'); return; }
        const out = await handle(request);
        const headers = { ...SECURITY };
        out.headers.forEach((v, k) => { headers[k] = v; });
        res.writeHead(out.status, headers);
        if (out.body) Readable.fromWeb(out.body).pipe(res);
        else res.end();
        return;
      }
      if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405, SECURITY).end(); return; }
      const file = staticFile(url.pathname);
      if (!file) { res.writeHead(404, { ...SECURITY, 'content-type': 'text/plain; charset=utf-8' }).end('Not found'); return; }
      res.writeHead(200, { ...SECURITY, 'x-frame-options': 'DENY', 'content-type': MIME[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-cache' });
      if (req.method === 'HEAD') res.end();
      else fs.createReadStream(file).pipe(res);
    } catch (err) {
      console.error('studio server error:', err?.name ?? 'Error');
      if (!res.headersSent) res.writeHead(500, SECURITY);
      res.end();
    }
  });
}
