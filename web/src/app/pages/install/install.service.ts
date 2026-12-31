import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { ApiHttpService } from '../../core/api-http.service';

export interface Requirement {
  key: string;
  ok: boolean;
  detail?: string;
}

/** The server check, and where the setup code was saved (null if it could not be). */
export interface InstallStatus {
  requirements: Requirement[];
  code_folder: string | null;
}

/** What the wizard sends: the setup code, the MySQL connection, the school and its first manager. */
export interface InstallRequest {
  setup_code: string;
  db: {
    driver: 'mysql';
    host: string;
    port: number;
    database: string;
    username: string;
    password: string;
  };
  school_name: string;
  timezone: string;
  locale: string;
  manager_name: string;
  manager_email: string;
  manager_password: string;
  demo_data: boolean;
  /** Which example school demo_data loads: swingeando, bosque or cabaret. */
  demo_school: string;
}

/** The install endpoints, only answered before the school is installed. */
@Injectable({ providedIn: 'root' })
export class InstallService {
  private readonly http = inject(ApiHttpService);
  /** For the two files that aren't the API's. */
  private readonly files = inject(HttpClient);

  /** What the server has and lacks to run the app. Also creates the setup code file. */
  status(): Promise<InstallStatus> {
    return this.http.get<InstallStatus>('install/status');
  }

  /**
   * Asks, as any visitor could, for two files under api/ that must stay
   * closed (the configuration and one every install has). True when one
   * comes back: the hosting ignores api/.htaccess. The browser asks, not the
   * server, which would have to call whatever address the visitor named.
   */
  async privateFilesOpen(): Promise<boolean> {
    const read = (path: string) =>
      firstValueFrom(this.files.get(path, { responseType: 'text' })).catch(() => '');
    const [env, composer] = await Promise.all([read('api/.env'), read('api/composer.json')]);
    return env.includes('APP_KEY=') || composer.includes('"twist-and-click/api"');
  }

  /** Fails with a validation error when the setup code is wrong. */
  checkCode(setupCode: string): Promise<unknown> {
    return this.http.post('install/code', { setup_code: setupCode });
  }

  /** Tries the MySQL connection; fails with a validation error that says what is wrong. */
  checkDatabase(setupCode: string, db: InstallRequest['db']): Promise<unknown> {
    return this.http.post('install/database', { setup_code: setupCode, db });
  }

  install(request: InstallRequest): Promise<unknown> {
    return this.http.post('install', request);
  }
}
