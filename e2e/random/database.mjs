// Reads the school's database from outside the app, through one PHP process
// (query.php), so that the run needs no database package of its own.
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';

export class Database {
  /** @param {NodeJS.ProcessEnv} env with DB_HOST, DB_PORT, DB_USERNAME and DB_PASSWORD */
  constructor(env) {
    this.php = spawn('php', [fileURLToPath(new URL('query.php', import.meta.url))], {
      env,
      stdio: ['pipe', 'pipe', 'inherit'],
    });
    this.waiting = [];
    createInterface({ input: this.php.stdout }).on('line', (line) => {
      const { rows, error } = JSON.parse(line);
      const { resolve, reject } = this.waiting.shift();
      if (error) reject(new Error(error));
      else resolve(rows);
    });
    this.php.on('exit', () => {
      const gone = new Error('The connection to the database is gone.');
      this.waiting.splice(0).forEach(({ reject }) => reject(gone));
    });
    this.php.stdin.on('error', () => {}); // said by "exit"
  }

  /** The rows of each query, in order. */
  all(queries) {
    return new Promise((resolve, reject) => {
      this.waiting.push({ resolve, reject });
      this.php.stdin.write(`${JSON.stringify(queries)}\n`);
    });
  }

  /** The rows of one query. */
  async rows(query) {
    return (await this.all([query]))[0];
  }

  close() {
    this.php.stdin.end();
  }
}
