#!/usr/bin/env node
// Serves the harness dashboard at http://localhost:4646 (local only).
import { createServer } from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
import { join, dirname, normalize, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 4646);
const TYPES = { '.html': 'text/html', '.json': 'application/json', '.jsonl': 'text/plain', '.js': 'text/javascript', '.css': 'text/css' };
const ALLOWED = ['dashboard/', 'state/status.json', 'state/events.jsonl', 'roadmap.json'];

createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  if (req.method === 'POST' && url.pathname === '/stop') {
    await writeFile(join(HERE, 'state/STOP'), 'stop');
    return res.writeHead(200).end('ok');
  }
  let p = url.pathname === '/' ? 'dashboard/index.html' : normalize(url.pathname).replace(/^\/+/, '');
  if (p.endsWith('/')) p += 'index.html';
  if (!ALLOWED.some((a) => p === a || (a.endsWith('/') && p.startsWith(a))) || p.includes('..')) return res.writeHead(404).end();
  try {
    const body = await readFile(join(HERE, p));
    res.writeHead(200, { 'content-type': TYPES[extname(p)] || 'text/plain', 'cache-control': 'no-store' }).end(body);
  } catch { res.writeHead(404).end(); }
}).listen(PORT, '127.0.0.1', () => console.log(`Dashboard: http://localhost:${PORT}`));
