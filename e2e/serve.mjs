// Serves the built Angular app (web/dist/web/browser) the way the release's
// .htaccess does: /api goes to Laravel, a file is sent as is, and any other
// path gets index.html, all under the release's Content-Security-Policy, so
// that what it blocks fails here too. Used by the end-to-end tests.
//
//   node e2e/serve.mjs <port> <api port>
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import { createServer, request } from 'node:http';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { apiPorts } from './php.mjs';

const [port = '4300', apiPort = '8001'] = process.argv.slice(2);
const root = fileURLToPath(new URL('../web/dist/web/browser/', import.meta.url));
const htaccess = readFileSync(new URL('../release/root.htaccess', import.meta.url), 'utf8');
const csp = /Content-Security-Policy "([^"]+)"/.exec(htaccess)[1];
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json',
};

/** How many requests each of the API's servers is answering: the next goes to the least busy. */
const busy = new Map(apiPorts(apiPort).map((each) => [each, 0]));

createServer((req, res) => {
  if (req.url.startsWith('/api/') || req.url === '/api') {
    const [least] = [...busy].sort((a, b) => a[1] - b[1])[0];
    busy.set(least, busy.get(least) + 1);
    const upstream = request(
      {
        host: '127.0.0.1',
        port: least,
        path: req.url,
        method: req.method,
        headers: req.headers,
      },
      (answer) => {
        res.writeHead(answer.statusCode ?? 502, answer.headers);
        answer.pipe(res);
      },
    );
    upstream.on('error', (error) => {
      // PHP itself stopped in the middle of an answer, which leaves nothing in its log.
      console.error(`No answer to ${req.method} ${req.url}: ${error.message}`);
      if (res.headersSent) res.destroy();
      else res.writeHead(502).end();
    });
    upstream.on('close', () => busy.set(least, busy.get(least) - 1));
    req.pipe(upstream);
    return;
  }
  const path = normalize(decodeURIComponent(req.url.split('?')[0])).replace(/^(\.\.[/\\])+/, '');
  let file = join(root, path);
  if (!file.startsWith(root) || !existsSync(file) || statSync(file).isDirectory()) {
    file = join(root, 'index.html');
  }
  res.writeHead(200, {
    'content-type': TYPES[extname(file)] ?? 'application/octet-stream',
    'content-security-policy': csp,
  });
  createReadStream(file).pipe(res);
}).listen(Number(port), '127.0.0.1', () => console.log(`App on http://127.0.0.1:${port}`));
