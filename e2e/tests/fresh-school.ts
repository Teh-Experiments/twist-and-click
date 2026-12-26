import { Page } from '@playwright/test';
import { ChildProcess, spawn, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { startPhp } from '../php.mjs';
import { PORTS } from '../ports';

const REPO = join(__dirname, '../..');
/** What a school uploads of the API, but for its packages, which are only linked. */
const UPLOADED = [
  'app',
  'bootstrap',
  'config',
  'database',
  'lang',
  'public',
  'resources',
  'routes',
];
const STORAGE = ['app/private', 'app/skins', 'framework/cache/data', 'framework/views', 'logs'];

/**
 * A copy of the app that nobody has installed yet, on ports of its own, with
 * its own api/.env, files and database: the demo school the other tests share
 * never notices. Installing, updating and restoring a copy need one.
 *
 * With DB_CONNECTION set (CI: MariaDB) its database is an empty one beside the
 * demo's. Otherwise it is an SQLite file, see fillsInSqlite().
 */
export class FreshSchool {
  readonly url = `http://127.0.0.1:${PORTS.freshApp}`;
  private readonly folder = mkdtempSync(join(tmpdir(), 'fresh-school-'));
  private readonly api = join(this.folder, 'api');
  private servers: ChildProcess[] = [];

  /** With `demo`, the public demo with its example school instead of a school to install. */
  constructor(private readonly demo = false) {}

  /** The database as the school would type it in the wizard. */
  readonly database = {
    host: process.env.DB_HOST ?? '127.0.0.1',
    port: process.env.DB_PORT ?? '3306',
    name: `${process.env.DB_DATABASE ?? 'dance'}_fresh`,
    username: process.env.DB_USERNAME ?? 'root',
    password: process.env.DB_PASSWORD ?? '',
  };
  private readonly sqlite = !process.env.DB_CONNECTION || process.env.DB_CONNECTION === 'sqlite';

  async start(): Promise<void> {
    for (const part of UPLOADED) {
      cpSync(join(REPO, 'api', part), join(this.api, part), { recursive: true });
    }
    cpSync(join(REPO, 'api/composer.json'), join(this.api, 'composer.json'));
    symlinkSync(join(REPO, 'api/vendor'), join(this.api, 'vendor'), 'junction');
    for (const dir of STORAGE) mkdirSync(join(this.api, 'storage', dir), { recursive: true });
    this.emptyDatabase();

    // Only what the wizard writes in api/.env counts, not the demo school's settings.
    const env = Object.fromEntries(
      Object.entries(process.env).filter(([key]) => !/^(APP|DB|MAIL|DANCE)_/.test(key)),
    );
    const router = join(
      REPO,
      'api/vendor/laravel/framework/src/Illuminate/Foundation/resources/server.php',
    );
    if (this.demo) this.loadDemo(env);
    this.servers = [
      ...startPhp(PORTS.freshApi, router, {
        cwd: join(this.api, 'public'),
        // No outside calls from the tests, and an SQLite file that never waits for the disk.
        env: { ...env, DANCE_LEAKED_PASSWORD_CHECK: 'false', DB_SYNCHRONOUS: 'OFF' },
        stdio: 'ignore',
      }),
      spawn(
        process.execPath,
        [join(REPO, 'e2e/serve.mjs'), `${PORTS.freshApp}`, `${PORTS.freshApi}`],
        { stdio: 'ignore' },
      ),
    ];
    await this.answers();
  }

  stop(): void {
    for (const server of this.servers) server.kill();
    rmSync(this.folder, { recursive: true, force: true, maxRetries: 5 });
  }

  /** The code the wizard asks for, as the school reads it in its hosting's file manager. */
  setupCode(): string {
    const folder = join(this.api, 'storage/app');
    const file = readdirSync(folder).find((name) => name.startsWith('install-code-'))!;
    return /[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}/.exec(readFileSync(join(folder, file), 'utf8'))![0];
  }

  /** Uploads a "later version", which brings one more table. */
  uploadLaterVersion(): void {
    writeFileSync(
      join(this.api, 'database/migrations/2999_01_01_000001_of_a_later_version.php'),
      `<?php

return new class extends Illuminate\\Database\\Migrations\\Migration
{
    public function up(): void
    {
        Illuminate\\Support\\Facades\\Schema::create('of_a_later_version', fn ($table) => $table->id());
    }
};
`,
    );
  }

  /**
   * The wizard only offers MySQL and MariaDB, as hostings do. On a computer
   * without one, what it sends is changed on the way to use an SQLite file.
   */
  async fillsInSqlite(page: Page): Promise<void> {
    if (!this.sqlite) return;
    await page.route('**/api/install{,/database}', async (route) => {
      const sent = route.request().postDataJSON();
      const db = { driver: 'sqlite', database: join(this.folder, 'school.sqlite') };
      await route.continue({ postData: JSON.stringify({ ...sent, db }) });
    });
  }

  private loadDemo(env: NodeJS.ProcessEnv): void {
    cpSync(join(REPO, 'api/artisan'), join(this.api, 'artisan'));
    const key = `base64:${randomBytes(32).toString('base64')}`;
    writeFileSync(
      join(this.api, '.env'),
      `APP_KEY=${key}\nAPP_URL=${this.url}\nDANCE_DEMO_MODE=true\nDANCE_ASSUME_INSTALLED=true\n`,
    );
    const made = spawnSync('php', ['artisan', 'demo:reset', '--force'], {
      cwd: this.api,
      env,
      encoding: 'utf8',
    });
    if (made.status !== 0) throw new Error(`No example school: ${made.stdout}${made.stderr}`);
  }

  private emptyDatabase(): void {
    if (this.sqlite) {
      writeFileSync(join(this.folder, 'school.sqlite'), '');
      return;
    }
    const { host, port, name, username, password } = this.database;
    const made = spawnSync(
      'php',
      [
        '-r',
        '[, $dsn, $user, $pass, $name] = $argv; $db = new PDO($dsn, $user, $pass);' +
          '$db->exec("DROP DATABASE IF EXISTS `$name`"); $db->exec("CREATE DATABASE `$name`");',
        `mysql:host=${host};port=${port}`,
        username,
        password,
        name,
      ],
      { encoding: 'utf8' },
    );
    if (made.status !== 0) throw new Error(`No database for the fresh school: ${made.stderr}`);
  }

  private async answers(): Promise<void> {
    for (let i = 0; i < 100; i++) {
      const up = await fetch(`${this.url}/api/session`).then(
        (answer) => answer.ok,
        () => false,
      );
      if (up) return;
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    throw new Error('The fresh school does not answer.');
  }
}
