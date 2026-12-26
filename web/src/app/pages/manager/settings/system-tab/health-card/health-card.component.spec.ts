import { TestBed } from '@angular/core/testing';
import { SystemApiService } from '../../../../../core/system-api.service';
import { health } from '../../../../../../testing/fixtures';
import {
  clickButton,
  mockNotify,
  mockService,
  provideTestApp,
  settle,
  textOf,
} from '../../../../../../testing/providers';
import { HealthCardComponent } from './health-card.component';

describe('HealthCardComponent', () => {
  async function render(methods: Record<string, unknown> = {}) {
    const api = mockService(SystemApiService, {
      health: health(),
      diagnostics: 'Twist and Click 1.0.0\n',
      ...methods,
    });
    const notify = mockNotify();
    TestBed.configureTestingModule({
      imports: [HealthCardComponent],
      providers: [provideTestApp(), api.provider, notify.provider],
    });
    const fixture = TestBed.createComponent(HealthCardComponent);
    fixture.detectChanges();
    await settle(fixture);
    return {
      fixture,
      el: fixture.nativeElement as HTMLElement,
      api: api.mock,
      notify: notify.mock,
    };
  }

  const states = (el: HTMLElement) =>
    [...el.querySelectorAll('li')].map((li) => li.getAttribute('data-state'));

  it('lists the checks, the ones to fix first', async () => {
    const { el } = await render();
    expect(states(el)).toEqual(['fail', 'warn', 'unknown', 'ok', 'ok', 'ok', 'ok']);
    expect(textOf(el)).toContain('settings.health.writable.fail');
    expect(textOf(el)).toContain('settings.health.mail.warn');
    expect(el.querySelector('[data-testid="summary"]')!.textContent).toContain(
      'settings.health.toFix',
    );
  });

  it('says all is good when nothing needs fixing', async () => {
    const { el } = await render({
      health: health({ checks: [{ key: 'https', state: 'ok', detail: null }] }),
    });
    expect(el.querySelector('[data-testid="summary"]')!.textContent).toContain(
      'settings.health.allGood',
    );
  });

  it('fills each sentence with what the check found', async () => {
    const { fixture } = await render();
    const card = fixture.componentInstance as unknown as {
      params(c: unknown): Record<'url' | 'when' | 'folders' | 'free' | 'version' | 'date', string>;
      sentence(c: unknown): string;
    };
    const [, envPrivate, , , disk, writable, php] = health().checks;
    expect(card.params(disk).free).toBe('12 GB');
    expect(card.params(writable).folders).toBe('api/storage/logs');
    expect(card.params(envPrivate).url).toBe('https://school.test/api/.env');
    expect(card.params(php)).toMatchObject({ version: '8.4.2' });
    expect(card.params(php).date).toContain('2028');
    const sender = {
      key: 'sender',
      state: 'unknown',
      detail: { domain: 'school.test', found: 'only_spf' },
    };
    expect(card.sentence(sender)).toBe('settings.health.sender.only_spf');
    expect(card.params(sender)).toMatchObject({ domain: 'school.test' });
    expect(
      card.params({ key: 'cron', state: 'ok', detail: { last_run: '2026-12-20T09:59:00Z' } }).when,
    ).not.toBe('');
    expect(card.params({ key: 'https', state: 'ok', detail: null })).toMatchObject({
      when: '',
      free: '',
      date: '',
    });
    const files = { key: 'own_files', state: 'warn', detail: { files: ['api/.env', 'api/x.log'] } };
    expect(card.params(files)).toMatchObject({ files: 'api/.env, api/x.log' });
    expect(card.sentence(files)).toBe('settings.health.own_files.warn');
    expect(card.sentence(php)).toBe('settings.health.php.ok');
    expect(
      card.sentence({ key: 'php', state: 'ok', detail: { version: '9.0.0', support_ends: null } }),
    ).toBe('settings.health.php.latest');
  });

  it('says when the copies were saved and downloaded, or that none ever was', async () => {
    const { fixture } = await render();
    const card = fixture.componentInstance as unknown as {
      params(c: unknown): Record<'when' | 'downloaded', string>;
      sentence(c: unknown): string;
    };
    const copies = (state: string, last_download: string | null) => ({
      key: 'copies',
      state,
      detail: { last_copy: '2026-12-20T03:00:00Z', last_download },
    });
    const fine = copies('ok', '2026-12-10T09:00:00Z');
    expect(card.sentence(fine)).toBe('settings.health.copies.ok');
    expect(card.params(fine).when).not.toBe('');
    expect(card.params(fine).downloaded).not.toBe('');

    expect(card.sentence(copies('warn', '2026-10-01T09:00:00Z'))).toBe(
      'settings.health.copies.warn',
    );
    const never = copies('warn', null);
    expect(card.sentence(never)).toBe('settings.health.copies.never');
    expect(card.params(never).downloaded).toBe('');
    // Red is about the copies not being made, whatever was downloaded.
    expect(card.sentence(copies('fail', null))).toBe('settings.health.copies.fail');
    expect(card.sentence({ key: 'copies', state: 'warn', detail: null })).toBe(
      'settings.health.copies.never',
    );
  });

  it('checks again', async () => {
    const { fixture, el, api } = await render();
    clickButton(el, 'settings.health.again');
    await settle(fixture);
    expect(api.health).toHaveBeenCalledTimes(2);
  });

  it('reports a failed check', async () => {
    const { el } = await render({ health: vi.fn().mockRejectedValue(new Error('x')) });
    expect(textOf(el)).toContain('common.loadFailed');
    expect(el.querySelectorAll('li')).toHaveLength(0);
  });

  it('copies the diagnostic info', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    const { fixture, el, notify } = await render();
    clickButton(el, 'settings.health.copy');
    await settle(fixture);
    expect(writeText).toHaveBeenCalledWith('Twist and Click 1.0.0\n');
    expect(notify.success).toHaveBeenCalledWith('settings.health.copied');

    writeText.mockRejectedValue(new Error('denied'));
    clickButton(el, 'settings.health.copy');
    await settle(fixture);
    expect(notify.error).toHaveBeenCalledWith(expect.any(Error), 'settings.health.copyFailed');
  });
});
