import { TestBed } from '@angular/core/testing';
import { LanguageService } from '../../../../core/language.service';
import { SystemApiService } from '../../../../core/system-api.service';
import { SystemInfo } from '../../../../core/school.model';
import { SessionService } from '../../../../core/session.service';
import { health, systemInfo } from '../../../../../testing/fixtures';
import {
  clickButton,
  fill,
  formDialogs,
  mockNotify,
  mockService,
  provideTestApp,
  settle,
  submit,
  textOf,
} from '../../../../../testing/providers';
import { SystemTabComponent } from './system-tab.component';

type Tab = SystemTabComponent & { guide(name: 'manager' | 'install'): string };

describe('SystemTabComponent', () => {
  async function render(system: SystemInfo = systemInfo(), answers: unknown[] = []) {
    const api = mockService(SystemApiService, {
      removeDemoData: {},
      system: systemInfo({ demo_data: false }),
      backups: [],
      health: health(),
      activity: [],
      setHttps: { enabled: true, in_file: true },
      setUpdateCheck: { enabled: false },
      setSource: { url: 'https://example.org/ours', own: 'https://example.org/ours' },
    });
    const notify = mockNotify();
    TestBed.configureTestingModule({
      imports: [SystemTabComponent],
      providers: [
        provideTestApp(),
        api.provider,
        notify.provider,
        formDialogs(...answers).provider,
      ],
    });
    const fixture = TestBed.createComponent(SystemTabComponent);
    fixture.componentRef.setInput('system', system);
    const changed = vi.fn();
    fixture.componentInstance.changed.subscribe(changed);
    fixture.detectChanges();
    await settle(fixture);
    return {
      fixture,
      el: fixture.nativeElement as HTMLElement,
      tab: fixture.componentInstance as Tab,
      api: api.mock,
      notify: notify.mock,
      changed,
    };
  }

  beforeEach(() => vi.clearAllMocks());

  it('asks for the health and the activity each time the tab opens', async () => {
    const { fixture, api } = await render();
    const open = async (on: boolean) => {
      fixture.componentRef.setInput('open', on);
      await settle(fixture);
    };
    await open(false);
    expect(api.health).toHaveBeenCalledTimes(1);
    await open(true);
    expect(api.health).toHaveBeenCalledTimes(2);
    expect(api.activity).toHaveBeenCalledTimes(2);
  });

  it('shows the version and guides, and removes the example data once the password is typed', async () => {
    const { fixture, el, tab, api, notify, changed } = await render(systemInfo(), [
      undefined,
      { current_password: 'secret' },
    ]);
    TestBed.inject(LanguageService).current.set('en');
    expect(textOf(el)).toContain('1.0.0');
    expect(el.querySelector('img[src="logo.svg"]')!.getAttribute('alt')).toBe('Twist and Click');
    expect(tab.guide('manager')).toBe('guides/en/manager.html');
    TestBed.inject(LanguageService).current.set('fr');
    expect(tab.guide('install')).toBe('guides/fr/install.html');
    clickButton(el, 'settings.system.removeDemo');
    await settle(fixture);
    expect(api.removeDemoData).not.toHaveBeenCalled();
    clickButton(el, 'settings.system.removeDemo');
    await settle(fixture);
    expect(api.removeDemoData).toHaveBeenCalledWith('secret');
    expect(changed).toHaveBeenCalledWith(expect.objectContaining({ demo_data: false }));
    expect(notify.success).toHaveBeenCalledWith('settings.system.demoRemoved');
  });

  it('passes the Force HTTPS switch on, with the copies of the database below', async () => {
    const { fixture, el, changed } = await render();
    expect(el.querySelector('app-backups-card')).not.toBeNull();
    el.querySelector<HTMLButtonElement>('app-https-card button[role="switch"]')!.click();
    await settle(fixture);
    expect(changed).toHaveBeenCalledWith(
      expect.objectContaining({ https: { enabled: true, available: true, secure: true } }),
    );
  });

  it('says when a newer version is out, and lets the school stop checking', async () => {
    const newer = {
      version: '1.2.0',
      url: 'https://example.com/get',
      notes: 'Outbox.',
      needs_php: null,
    };
    const { fixture, el, api, changed } = await render(
      systemInfo({ updates: { available: true, enabled: true, newer } }),
    );
    const box = el.querySelector('[data-testid="newer"]') as HTMLElement;
    expect(textOf(box)).toContain('Outbox.');
    expect(box.querySelector('a')!.getAttribute('href')).toBe('https://example.com/get');
    el.querySelector<HTMLButtonElement>('#st-updates')!.click();
    await settle(fixture);
    expect(api.setUpdateCheck).toHaveBeenCalledWith(false);
    expect(changed).toHaveBeenCalled();
    // The download would leave this server without an app: its PHP comes first.
    TestBed.resetTestingModule();
    const old = await render(
      systemInfo({
        updates: { available: true, enabled: true, newer: { ...newer, needs_php: '8.5' } },
      }),
    );
    const told = old.el.querySelector('[data-testid="newer"]') as HTMLElement;
    expect(textOf(told)).toContain('settings.updates.needsPhp');
    expect(told.querySelector('a')).toBeNull();
    TestBed.resetTestingModule();
    const off = await render(
      systemInfo({ updates: { available: false, enabled: true, newer: null } }),
    );
    expect(off.el.querySelector('#st-updates')).toBeNull();
    expect(off.el.querySelector('[data-testid="newer"]')).toBeNull();
  });

  it('links to the source code and keeps the address a school sets', async () => {
    const none = await render();
    expect(textOf(none.el.querySelector('section')!)).not.toContain('common.sourceCode');
    TestBed.resetTestingModule();
    const { fixture, el, changed } = await render(
      systemInfo({ source: { url: 'https://example.com/code', own: null } }),
    );
    expect(el.querySelector('a[href="https://example.com/code"]')).not.toBeNull();
    fill(el, '#st-source', 'https://example.org/ours');
    submit(el.querySelector<HTMLElement>('app-source-card')!);
    await settle(fixture);
    expect(changed).toHaveBeenCalledWith(
      expect.objectContaining({
        source: { url: 'https://example.org/ours', own: 'https://example.org/ours' },
      }),
    );
  });

  it('says how many of the school’s own students are in the example classes', async () => {
    const none = await render();
    expect(textOf(none.el)).not.toContain('demoOwnStudents');
    TestBed.resetTestingModule();
    const some = await render(systemInfo({ demo_own_students: 3 }));
    expect(textOf(some.el)).toContain('settings.system.demoOwnStudents.other');
  });

  it('hides the health panel and server details in the public demo', async () => {
    const { fixture, el } = await render(systemInfo({ php: null }));
    expect(el.querySelector('app-health-card')).not.toBeNull();
    expect(textOf(el)).not.toContain('PHP');
    TestBed.inject(SessionService).demo.set(true);
    fixture.detectChanges();
    await settle(fixture);
    expect(el.querySelector('app-health-card')).toBeNull();
    expect(el.querySelector('app-source-card')).toBeNull();
  });
});
