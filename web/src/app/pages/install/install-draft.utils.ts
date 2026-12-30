import { Injectable } from '@angular/core';
import { keepHere, readKept } from '../../core/device-storage.utils';

const KEY = 'tc.install';

/** What was typed in the wizard, without what opens anything: the setup code and the passwords. */
export interface InstallDraft {
  db: { host: string; port: number | null; database: string; username: string };
  school: {
    school_name: string;
    timezone: string;
    /** Only when another than the wizard's was picked. */
    locale: string | null;
    manager_name: string;
    manager_email: string;
    demo_data: boolean;
    demo_school: string;
  };
}

/**
 * Keeps what was typed in the install wizard when its page is loaded again,
 * until the browser's tab is closed or the school is installed. It takes the
 * fields one by one, so that a new secret one is never kept by accident.
 */
@Injectable({ providedIn: 'root' })
export class InstallDraftService {
  read(): InstallDraft | null {
    try {
      return JSON.parse(readKept(KEY, 'sessionStorage') ?? 'null') as InstallDraft | null;
    } catch {
      return null;
    }
  }

  save({ db, school }: InstallDraft): void {
    const draft: InstallDraft = {
      db: { host: db.host, port: db.port, database: db.database, username: db.username },
      school: {
        school_name: school.school_name,
        timezone: school.timezone,
        locale: school.locale,
        manager_name: school.manager_name,
        manager_email: school.manager_email,
        demo_data: school.demo_data,
        demo_school: school.demo_school,
      },
    };
    keepHere(KEY, JSON.stringify(draft), 'sessionStorage');
  }

  clear(): void {
    keepHere(KEY, null, 'sessionStorage');
  }
}
