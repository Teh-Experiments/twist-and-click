// Starts PHP's own server for the end-to-end tests, answering four requests at
// once: pages ask for several things together, and the health check in Settings
// makes the API ask itself, which a server that does one thing at a time can
// only leave waiting.
//
// On Linux and macOS PHP does that by itself (PHP_CLI_SERVER_WORKERS). On
// Windows it can't, so there are four servers on ports in a row, and serve.mjs
// shares the requests out. They also keep the compiled code in memory
// (opcache), without which each answer takes about five times longer there.
import { spawn } from 'node:child_process';

const WORKERS = 4;
const windows = process.platform === 'win32';

/** The ports the API that starts at `port` listens on. */
export function apiPorts(port) {
  return Array.from({ length: windows ? WORKERS : 1 }, (_, i) => Number(port) + i);
}

/** Starts the API at `port`, with the options of node's spawn, and returns its processes. */
export function startPhp(port, router, options) {
  const env = { ...options.env, PHP_CLI_SERVER_WORKERS: `${WORKERS}` };
  return apiPorts(port).map((each) =>
    spawn('php', [...opcache(each), '-S', `127.0.0.1:${each}`, router], {
      ...options,
      env: windows ? options.env : env,
    }),
  );
}

function opcache(port) {
  if (!windows) return [];
  return [
    'zend_extension=opcache',
    'opcache.enable=1',
    'opcache.enable_cli=1',
    // Notice at once a PHP file that changed.
    'opcache.revalidate_freq=0',
    // Each server keeps its own.
    `opcache.cache_id=e2e-${port}`,
  ].flatMap((setting) => ['-d', setting]);
}
