// The made-up school the random run uses: its own database and storage folder,
// Laravel answering several requests at once, and a clock the run sets.
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { startPhp } from '../php.mjs';
import { Database } from './database.mjs';

const api = fileURLToPath(new URL('../../api/', import.meta.url));
const router = fileURLToPath(new URL('router.php', import.meta.url));

export class School {
  /** @param {{ port: number, database: string, now: Date }} options */
  constructor({ port, database, now }) {
    this.port = port;
    this.url = `http://127.0.0.1:${port}`;
    this.folder = mkdtempSync(join(tmpdir(), 'random-school-'));
    this.clock = join(this.folder, 'clock');
    this.setClock(now);
    const storage = join(this.folder, 'storage');
    for (const each of ['app/private', 'logs', 'framework/cache/data', 'framework/sessions']) {
      mkdirSync(join(storage, each), { recursive: true });
    }
    mkdirSync(join(storage, 'framework/views'));
    const ini = join(this.folder, 'ini');
    mkdirSync(ini);
    // With E, Laravel finds LARAVEL_STORAGE_PATH.
    const clock = fileURLToPath(new URL('clock.php', import.meta.url));
    writeFileSync(join(ini, 'random.ini'), `auto_prepend_file="${clock}"\nvariables_order=EGPCS\n`);
    this.log = join(storage, 'logs/laravel.log');
    this.databaseName = database;
    const server = {
      DB_HOST: process.env.DB_HOST ?? '127.0.0.1',
      DB_PORT: process.env.DB_PORT ?? '3306',
      DB_USERNAME: process.env.DB_USERNAME ?? 'root',
      DB_PASSWORD: process.env.DB_PASSWORD ?? '',
    };
    this.db = new Database({ ...process.env, ...server });
    this.env = {
      ...process.env,
      ...server,
      DB_CONNECTION: process.env.DB_CONNECTION ?? 'mariadb',
      DB_DATABASE: database,
      PHP_INI_SCAN_DIR: `${process.env.PHP_INI_SCAN_DIR ?? ''}${delimiter}${ini}`,
      RANDOM_CLOCK: this.clock,
      LARAVEL_STORAGE_PATH: storage,
      APP_ENV: 'local',
      APP_DEBUG: 'true',
      APP_KEY: `base64:${Buffer.alloc(32, 'random').toString('base64')}`,
      APP_URL: this.url,
      APP_LOCALE: 'en',
      BCRYPT_ROUNDS: '4',
      CACHE_STORE: 'file',
      SESSION_DRIVER: 'database',
      SESSION_LIFETIME: '525600', // weeks go by in a run
      QUEUE_CONNECTION: 'sync',
      LOG_CHANNEL: 'single',
      MAIL_MAILER: 'array',
      DANCE_ASSUME_INSTALLED: 'true',
      DANCE_LEAKED_PASSWORD_CHECK: 'false',
    };
  }

  /** What time it is for the app, and for the rules. */
  setClock(now) {
    this.now = now;
    writeFileSync(this.clock, now.toISOString());
  }

  /** Makes the school from nothing and opens its doors. */
  async open() {
    await this.db.all([
      `drop database if exists \`${this.databaseName}\``,
      `create database \`${this.databaseName}\` character set utf8mb4 collate utf8mb4_unicode_ci`,
      `use \`${this.databaseName}\``,
    ]);
    this.artisan('migrate', '--seed', '--force');
    const options = { cwd: `${api}public`, env: this.env, stdio: 'ignore' };
    this.servers = startPhp(this.port, router, options);
    for (let i = 0; i < 100; i++) {
      const up = await fetch(`${this.url}/up`).then(
        (r) => r.ok,
        () => false,
      );
      if (up) return;
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    throw new Error(`The API does not answer on port ${this.port}.`);
  }

  /** Runs an artisan command at the school's hour, and says what went wrong if it failed. */
  artisan(...command) {
    const run = spawnSync('php', ['artisan', ...command], {
      cwd: api,
      env: this.env,
      encoding: 'utf8',
    });
    if (run.status !== 0) throw new Error(`artisan ${command[0]}: ${run.stdout}${run.stderr}`);
    return run.stdout;
  }

  /** Closes everything. The database stays, to look at what happened, until the next run. */
  close() {
    this.servers?.forEach((server) => server.kill());
    this.db.close();
    rmSync(this.folder, { recursive: true, force: true });
  }
}
