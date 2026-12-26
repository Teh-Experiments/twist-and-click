import { TestBed } from '@angular/core/testing';
import { SystemApiService } from '../../../../../core/system-api.service';
import { backup } from '../../../../../../testing/fixtures';
import {
  clickButton,
  formDialogs,
  mockNotify,
  mockService,
  provideTestApp,
  settle,
  textOf,
} from '../../../../../../testing/providers';
import { BackupsCardComponent } from './backups-card.component';

describe('BackupsCardComponent', () => {
  /** What the manager types in the dialog every action opens first. */
  const PASSWORD = { current_password: 'secret' };
  const manual = backup({
    name: 'backup-20261219-090000-manual.jsonl.gz',
    reason: 'manual',
    size: 800 * 1024,
  });

  async function render(methods: Record<string, unknown> = {}, answers: unknown[] = []) {
    const api = mockService(SystemApiService, {
      backups: [backup(), manual],
      createBackup: { name: 'new', data: [backup({ name: 'new' }), backup(), manual] },
      restoreBackup: { rows: 10, saved_before: 'x' },
      deleteBackup: null,
      downloadBackup: new Blob(['copy']),
      ...methods,
    });
    const notify = mockNotify();
    const dialogs = formDialogs(...answers);
    TestBed.configureTestingModule({
      imports: [BackupsCardComponent],
      providers: [provideTestApp(), api.provider, notify.provider, dialogs.provider],
    });
    const fixture = TestBed.createComponent(BackupsCardComponent);
    fixture.detectChanges();
    await settle(fixture);
    return {
      fixture,
      el: fixture.nativeElement as HTMLElement,
      api: api.mock,
      notify: notify.mock,
      dialogs: dialogs.mock,
    };
  }

  const rows = (el: HTMLElement) => el.querySelectorAll('li');

  it('lists the copies with why they were made and their size', async () => {
    const { el } = await render();
    expect(rows(el)).toHaveLength(2);
    // The day and the time in the school: what tells one from another.
    expect(textOf(rows(el)[0] as HTMLElement)).toMatch(/20 de diciembre de 2026 a las 1[01]:00/);
    expect(textOf(el)).toContain('settings.backups.reason.update · 2,5 MB');
    expect(textOf(el)).toContain('settings.backups.reason.manual · 800 KB');
    // No link to the file: it only comes with the password. Every button says which copy it is about.
    expect(rows(el)[0].querySelector('a')).toBeNull();
    const names = [...rows(el)[0].querySelectorAll('button')].map((b) =>
      b.getAttribute('aria-label'),
    );
    expect(names).toEqual([
      expect.stringMatching(/^settings\.backups\.download: ./),
      expect.stringMatching(/^settings\.backups\.restore: ./),
      expect.stringMatching(/^common\.delete: ./),
    ]);
  });

  it('makes a copy now', async () => {
    const { fixture, el, api, notify } = await render();
    clickButton(el, 'settings.backups.create');
    await settle(fixture);
    expect(api.createBackup).toHaveBeenCalled();
    expect(rows(el)).toHaveLength(3);
    expect(notify.success).toHaveBeenCalledWith('settings.backups.created');
  });

  const button = (el: HTMLElement, row: number, n: number) =>
    rows(el)[row].querySelectorAll('button')[n].click();
  const asked = (dialogs: { open: ReturnType<typeof vi.fn> }) =>
    dialogs.open.mock.calls.map(([, data]) => (data as { title: string }).title);

  it('downloads a copy once the password is typed', async () => {
    const save = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:copy');
    const { fixture, el, api, dialogs } = await render({}, [undefined, PASSWORD]);
    button(el, 0, 0);
    await settle(fixture);
    expect(api.downloadBackup).not.toHaveBeenCalled();

    button(el, 0, 0);
    await settle(fixture);
    expect(asked(dialogs)).toEqual(Array(2).fill('settings.backups.downloadTitle'));
    expect(api.downloadBackup).toHaveBeenCalledWith(
      'backup-20261220-100000-update.jsonl.gz',
      'secret',
    );
    expect(save).toHaveBeenCalledTimes(1);
    vi.restoreAllMocks();
  });

  it('puts a copy back once the password is typed, then reloads', async () => {
    const reload = vi.fn();
    vi.stubGlobal('location', { reload });
    const { fixture, el, api, dialogs } = await render({}, [undefined, PASSWORD]);
    button(el, 0, 1);
    await settle(fixture);
    expect(api.restoreBackup).not.toHaveBeenCalled();
    expect(reload).not.toHaveBeenCalled();

    button(el, 0, 1);
    await settle(fixture);
    expect(dialogs.open.mock.calls[1][1]).toMatchObject({
      title: 'settings.backups.restoreTitle',
      danger: true,
    });
    expect(api.restoreBackup).toHaveBeenCalledWith(
      'backup-20261220-100000-update.jsonl.gz',
      'secret',
    );
    expect(reload).toHaveBeenCalled();
    vi.unstubAllGlobals();
  });

  it('deletes a copy once the password is typed', async () => {
    const { fixture, el, api, dialogs } = await render({}, [undefined, PASSWORD]);
    button(el, 1, 2);
    await settle(fixture);
    expect(api.deleteBackup).not.toHaveBeenCalled();
    expect(rows(el)).toHaveLength(2);

    button(el, 1, 2);
    await settle(fixture);
    expect(asked(dialogs)[1]).toBe('settings.backups.deleteTitle');
    expect(api.deleteBackup).toHaveBeenCalledWith(manual.name, 'secret');
    expect(rows(el)).toHaveLength(1);
  });

  it('says when there are none and reports failures', async () => {
    const { el } = await render({ backups: [] });
    expect(textOf(el)).toContain('settings.backups.none');
    TestBed.resetTestingModule();
    const failed = await render({
      backups: vi.fn().mockRejectedValue(new Error('x')),
      createBackup: vi.fn().mockRejectedValue(new Error('x')),
    });
    expect(failed.el.querySelector('app-list-skeleton')).toBeNull();
    expect(textOf(failed.el)).toContain('common.loadFailed');
    await failed.fixture.componentInstance.create();
    expect(failed.notify.error).toHaveBeenCalledTimes(1);
  });
});
