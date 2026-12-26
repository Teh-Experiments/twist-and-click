// Starts the Laravel API for the end-to-end tests on a fresh database with
// the demo school (the same seed as local development).
//
// The database comes from the DB_* environment variables when DB_CONNECTION
// is set (CI uses MariaDB); otherwise a throwaway SQLite file, so the
// development database is never touched.
//
//   node e2e/start-api.mjs <port> <app port> <smtp port>
import { spawnSync } from 'node:child_process';
import { closeSync, openSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { startPhp } from './php.mjs';

const [port = '8001', appPort = '4300', smtpPort = '2526'] = process.argv.slice(2);
const api = fileURLToPath(new URL('../api/', import.meta.url));
const recaps = `${api}storage/framework/e2e-recaps`;
rmSync(recaps, { recursive: true, force: true });
const skins = `${api}storage/framework/e2e-skins`;
rmSync(skins, { recursive: true, force: true });
const env = {
  ...process.env,
  APP_ENV: 'local',
  // Links in emails open the app, and every email lands in the tests' own mailbox (mail.mjs).
  APP_URL: `http://127.0.0.1:${appPort}`,
  MAIL_MAILER: 'smtp',
  MAIL_HOST: '127.0.0.1',
  MAIL_PORT: smtpPort,
  APP_LOCALE: 'es',
  // No outside calls from the tests.
  DANCE_LEAKED_PASSWORD_CHECK: 'false',
  DANCE_RECAP_PATH: recaps,
  DANCE_SKINS_PATH: skins,
};
if (!process.env.DB_CONNECTION) {
  const file = `${api}storage/framework/e2e.sqlite`;
  closeSync(openSync(file, 'w')); // empty it
  // It is thrown away, so nothing waits until the disk has it: some take seconds now and then.
  Object.assign(env, { DB_CONNECTION: 'sqlite', DB_DATABASE: file, DB_SYNCHRONOUS: 'OFF' });
}

const migrate = spawnSync('php', ['artisan', 'migrate:fresh', '--seed', '--force'], {
  cwd: api,
  env,
  stdio: 'inherit',
});
if (migrate.status !== 0) process.exit(migrate.status ?? 1);

// PHP's own server, like `artisan serve` (which drops this environment) but keeping it.
const router = '../vendor/laravel/framework/src/Illuminate/Foundation/resources/server.php';
const servers = startPhp(port, router, { cwd: `${api}public`, env, stdio: 'inherit' });
const stop = () => servers.forEach((server) => server.kill());
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
for (const server of servers) {
  server.on('exit', (code) => {
    stop();
    process.exit(code ?? 0);
  });
}
