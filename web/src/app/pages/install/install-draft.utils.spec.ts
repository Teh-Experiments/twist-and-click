import { InstallDraft, clearDraft, readDraft, saveDraft } from './install-draft.utils';

describe('install draft', () => {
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
    expect(readDraft()).toBeNull();
    const typed = {
      db: { ...draft.db, password: 'db-secret' },
      school: { ...draft.school, manager_password: 'my-secret' },
    };
    saveDraft(typed);
    expect(readDraft()).toEqual(draft);
    expect(sessionStorage.getItem('tc.install')).not.toContain('secret');
    clearDraft();
    expect(readDraft()).toBeNull();
  });

  it('starts from nothing when what is kept cannot be read', () => {
    sessionStorage.setItem('tc.install', '{half');
    expect(readDraft()).toBeNull();
  });
});
