import { TestBed } from '@angular/core/testing';
import { InstallDraft, InstallDraftService } from './install-draft.service';

describe('InstallDraftService', () => {
  const draft: InstallDraft = {
    db: { host: 'localhost', port: 3306, database: 'school', username: 'root' },
    school: {
      school_name: 'Swing Lab',
      timezone: 'Europe/Madrid',
      locale: null,
      manager_name: 'Ana Gil',
      manager_email: 'ana@example.com',
      demo_data: false,
      demo_school: 'swingeando',
    },
  };

  afterEach(() => sessionStorage.clear());

  it('keeps what was typed, without the passwords, until it is cleared', () => {
    const service = TestBed.inject(InstallDraftService);
    expect(service.read()).toBeNull();
    const typed = {
      db: { ...draft.db, password: 'db-secret' },
      school: { ...draft.school, manager_password: 'my-secret' },
    };
    service.save(typed);
    expect(service.read()).toEqual(draft);
    expect(sessionStorage.getItem('tc.install')).not.toContain('secret');
    service.clear();
    expect(service.read()).toBeNull();
  });

  it('starts from nothing when what is kept cannot be read', () => {
    sessionStorage.setItem('tc.install', '{half');
    expect(TestBed.inject(InstallDraftService).read()).toBeNull();
  });
});
