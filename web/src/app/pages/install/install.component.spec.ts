import { HttpErrorResponse } from '@angular/common/http';
import { DOCUMENT } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { LanguageService } from '../../core/language.service';
import { SessionService } from '../../core/session.service';
import {
  choose,
  clickButton,
  fill,
  optionsOf,
  provideTestApp,
  settle,
  textOf,
} from '../../../testing/providers';
import { InstallComponent } from './install.component';
import { InstallService } from './install.service';

/** The real page with another address: the wizard reads its protocol and host. */
function fakeDocument(protocol: string, hostname: string): Document {
  return new Proxy(document, {
    get: (real, key) => {
      if (key === 'location') return { protocol, hostname };
      const value = Reflect.get(real, key) as unknown;
      return typeof value === 'function' ? value.bind(real) : value;
    },
  });
}

describe('InstallComponent', () => {
  const installer = {
    status: vi.fn(),
    privateFilesOpen: vi.fn(),
    checkCode: vi.fn(),
    checkDatabase: vi.fn(),
    install: vi.fn(),
  };

  async function render() {
    TestBed.configureTestingModule({
      imports: [InstallComponent],
      providers: [provideTestApp(), { provide: InstallService, useValue: installer }],
    });
    const router = TestBed.inject(Router);
    vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    const load = vi.spyOn(TestBed.inject(SessionService), 'load').mockResolvedValue();
    const fixture = TestBed.createComponent(InstallComponent);
    fixture.detectChanges();
    await settle(fixture);
    return { fixture, el: fixture.nativeElement as HTMLElement, router, load };
  }

  beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();
    installer.status.mockResolvedValue({
      requirements: [
        { key: 'php', ok: true, detail: '8.4' },
        { key: 'pdo_mysql', ok: true },
      ],
      code_folder: 'api/storage/app',
    });
    installer.privateFilesOpen.mockResolvedValue(false);
    installer.checkCode.mockResolvedValue(null);
    installer.checkDatabase.mockResolvedValue(null);
  });

  async function toDatabaseStep(page: Awaited<ReturnType<typeof render>>) {
    fill(page.el, '#in-code', 'ABCD-EFGH-JKMN');
    page.el.querySelector('form')!.dispatchEvent(new Event('submit'));
    await settle(page.fixture);
  }

  async function toSchoolStep() {
    const page = await render();
    await toDatabaseStep(page);
    fill(page.el, '#in-db', 'school');
    fill(page.el, '#in-user', 'root');
    page.el.querySelectorAll('form')[0].dispatchEvent(new Event('submit'));
    await settle(page.fixture);
    return page;
  }

  it("gives the school the wizard's language until another is picked", async () => {
    const { fixture, el } = await toSchoolStep();
    const language = TestBed.inject(LanguageService);
    language.current.set('de');
    await settle(fixture);
    expect(textOf(el.querySelector('#in-locale')!)).toContain('Deutsch');
    choose(el, '#in-locale', 'English');
    language.current.set('fr');
    await settle(fixture);
    expect(textOf(el.querySelector('#in-locale')!)).toContain('English');
  });

  it('checks the server first', async () => {
    const { el } = await render();
    expect(textOf(el)).toContain('install.req.php');
    expect(textOf(el)).toContain('8.4');
    expect(el.querySelector('img[src="logo.svg"]')!.getAttribute('alt')).toBe('Twist and Click');
  });

  it('cannot go on while a requirement is missing, and checks again', async () => {
    installer.status.mockResolvedValueOnce({
      requirements: [{ key: 'php', ok: false, detail: '7.4' }],
      code_folder: 'api/storage/app',
    });
    const { el, fixture } = await render();
    expect((el.querySelector('button[disabled]') as HTMLButtonElement)?.textContent).toContain(
      'common.next',
    );
    clickButton(el, 'install.recheck');
    await settle(fixture);
    expect(installer.status).toHaveBeenCalledTimes(2);
  });

  it('explains when the hosting lets anyone download the private files', async () => {
    installer.privateFilesOpen.mockResolvedValueOnce(true);
    const { el } = await render();
    expect(textOf(el)).toContain('install.req.private');
    expect(el.querySelector('[aria-label="install.reqBad"]')).not.toBeNull();
    expect(textOf(el)).toContain('install.privateFailed');
    expect(el.querySelector('#in-code')).toBeNull();
  });

  it('lists the private files as closed when the browser cannot get them', async () => {
    const { el } = await render();
    expect(textOf(el)).toContain('install.req.private');
    expect(el.querySelector('[aria-label="install.reqBad"]')).toBeNull();
    expect(textOf(el)).not.toContain('install.privateFailed');
    expect(el.querySelector('#in-code')).not.toBeNull();
  });

  it('warns that passwords would travel in the clear when the page is not on https', async () => {
    const page = (protocol: string, hostname: string) =>
      TestBed.overrideProvider(DOCUMENT, { useValue: fakeDocument(protocol, hostname) });
    page('http:', 'school.example');
    const plain = await render();
    expect(plain.el.querySelector('[data-testid="no-https"]')!.textContent).toContain(
      'install.noHttps',
    );
    // Not in the way of installing: some schools add the certificate after.
    expect(plain.el.querySelector('#in-code')).not.toBeNull();

    for (const [protocol, hostname] of [
      ['https:', 'school.example'],
      ['http:', 'localhost'],
    ]) {
      TestBed.resetTestingModule();
      page(protocol, hostname);
      expect((await render()).el.querySelector('[data-testid="no-https"]')).toBeNull();
    }
  });

  it('says when the API cannot be reached', async () => {
    installer.status.mockRejectedValueOnce(new HttpErrorResponse({ status: 0 }));
    const { el } = await render();
    expect(textOf(el)).toContain('errors.network');
  });

  it('asks for the setup code saved on the server before the database', async () => {
    const page = await render();
    const { el, fixture } = page;
    expect(textOf(el)).toContain('api/storage/app');
    el.querySelector('form')!.dispatchEvent(new Event('submit'));
    await settle(fixture);
    expect(installer.checkCode).not.toHaveBeenCalled();
    installer.checkCode.mockRejectedValueOnce(
      new HttpErrorResponse({ status: 422, error: { message: 'The setup code is not right.' } }),
    );
    await toDatabaseStep(page);
    expect(installer.checkCode).toHaveBeenCalledWith('ABCD-EFGH-JKMN');
    expect(el.querySelector('[role="alert"]')!.textContent).toContain('setup code is not right');
    expect(el.querySelector('#in-db')).toBeNull();
    await toDatabaseStep(page);
    expect(el.querySelector('#in-db')).not.toBeNull();
  });

  it('cannot go on when the setup code file could not be written', async () => {
    installer.status.mockResolvedValueOnce({
      requirements: [{ key: 'php', ok: true }],
      code_folder: null,
    });
    const { el } = await render();
    expect(el.querySelector('#in-code')).toBeNull();
    expect((el.querySelector('button[disabled]') as HTMLButtonElement)?.textContent).toContain(
      'common.next',
    );
  });

  it('needs the database details before the school', async () => {
    const page = await render();
    const { el, fixture } = page;
    await toDatabaseStep(page);
    el.querySelector('form')!.dispatchEvent(new Event('submit'));
    await settle(fixture);
    expect(el.querySelector('#in-db')).not.toBeNull();
    clickButton(el, 'common.back');
    fixture.detectChanges();
    expect(el.querySelector('#in-db')).toBeNull();
  });

  it('tries the database before asking for the school', async () => {
    installer.checkDatabase.mockRejectedValueOnce(
      new HttpErrorResponse({ status: 422, error: { message: 'The password is not right.' } }),
    );
    const { el, fixture } = await toSchoolStep();
    expect(installer.checkDatabase).toHaveBeenCalledWith(
      'ABCD-EFGH-JKMN',
      expect.objectContaining({ driver: 'mysql', port: 3306, database: 'school' }),
    );
    expect(el.querySelector('[role="alert"]')!.textContent).toContain('password is not right');
    expect(el.querySelector('#in-school')).toBeNull();
    el.querySelector('form')!.dispatchEvent(new Event('submit'));
    await settle(fixture);
    expect(el.querySelector('#in-school')).not.toBeNull();
  });

  it('installs and sends the manager to log in', async () => {
    installer.install.mockResolvedValue({});
    const { el, fixture, router, load } = await toSchoolStep();
    fill(el, '#in-school', 'Swing Lab');
    fill(el, '#in-mname', 'Ana Gil');
    fill(el, '#in-memail', 'ana@example.com');
    fill(el, '#in-mpass', 'Long-enough-1');
    el.querySelector('form')!.dispatchEvent(new Event('submit'));
    await settle(fixture);
    expect(installer.install).toHaveBeenCalledWith(
      expect.objectContaining({
        setup_code: 'ABCD-EFGH-JKMN',
        db: expect.objectContaining({ driver: 'mysql', database: 'school', username: 'root' }),
        school_name: 'Swing Lab',
        manager_email: 'ana@example.com',
        demo_data: false,
      }),
    );
    expect(load).toHaveBeenCalled();
    expect(sessionStorage.getItem('tc.install')).toBeNull();
    expect(router.navigateByUrl).toHaveBeenCalledWith('/login', {
      state: { email: 'ana@example.com' },
    });
  });

  it('can load another example school', async () => {
    installer.install.mockResolvedValue({});
    const { el, fixture } = await toSchoolStep();
    expect(el.querySelector('#in-demo-school')).toBeNull();
    (el.querySelector('#in-demo') as HTMLElement).click();
    await settle(fixture);
    expect(optionsOf(el, '#in-demo-school')).toEqual([
      'install.demoSchools.swingeando',
      'install.demoSchools.bosque',
      'install.demoSchools.cabaret',
    ]);
    choose(el, '#in-demo-school', 'install.demoSchools.cabaret');
    fill(el, '#in-school', 'Swing Lab');
    fill(el, '#in-mname', 'Ana Gil');
    fill(el, '#in-memail', 'ana@example.com');
    fill(el, '#in-mpass', 'Long-enough-1');
    el.querySelector('form')!.dispatchEvent(new Event('submit'));
    await settle(fixture);
    expect(installer.install).toHaveBeenCalledWith(
      expect.objectContaining({ demo_data: true, demo_school: 'cabaret' }),
    );
  });

  it('does not install with an incomplete school step, and shows install errors', async () => {
    installer.install.mockRejectedValue(
      new HttpErrorResponse({ status: 422, error: { message: 'Cannot connect to the database' } }),
    );
    const { el, fixture } = await toSchoolStep();
    el.querySelector('form')!.dispatchEvent(new Event('submit'));
    await settle(fixture);
    expect(installer.install).not.toHaveBeenCalled();
    fill(el, '#in-school', 'Swing Lab');
    fill(el, '#in-mname', 'Ana Gil');
    fill(el, '#in-memail', 'ana@example.com');
    fill(el, '#in-mpass', 'Long-enough-1');
    el.querySelector('form')!.dispatchEvent(new Event('submit'));
    await settle(fixture);
    expect(el.querySelector('[role="alert"]')!.textContent).toContain('Cannot connect');
    clickButton(el, 'common.back');
    fixture.detectChanges();
    expect(el.querySelector('#in-db')).not.toBeNull();
  });

  it('switches the wizard language', async () => {
    const { el, fixture } = await render();
    const use = vi.spyOn(TestBed.inject(LanguageService), 'use').mockResolvedValue(true);
    choose(el, 'app-select', 'English');
    await settle(fixture);
    expect(use).toHaveBeenCalledWith('en');
  });

  it("offers the device's time zone by the name it has today", async () => {
    const { resolvedOptions } = Intl.DateTimeFormat.prototype;
    vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions').mockImplementation(function (
      this: Intl.DateTimeFormat,
    ) {
      return { ...resolvedOptions.call(this), timeZone: 'Asia/Calcutta' };
    });
    const { el } = await toSchoolStep();
    expect(el.querySelector<HTMLInputElement>('#in-tz')!.value).toBe('Asia/Kolkata');
    vi.restoreAllMocks();
  });

  it('keeps what was typed when the page is loaded again, but no password or code', async () => {
    const first = await toSchoolStep();
    fill(first.el, '#in-school', 'Swing Lab');
    fill(first.el, '#in-memail', 'ana@example.com');
    fill(first.el, '#in-mpass', 'Long-enough-1');
    choose(first.el, '#in-locale', 'Deutsch');
    await settle(first.fixture);
    TestBed.resetTestingModule();

    const page = await render();
    expect(page.el.querySelector<HTMLInputElement>('#in-code')!.value).toBe('');
    await toDatabaseStep(page);
    const value = (id: string) => page.el.querySelector<HTMLInputElement>(id)!.value;
    expect([value('#in-db'), value('#in-user'), value('#in-pass')]).toEqual(['school', 'root', '']);
    page.el.querySelector('form')!.dispatchEvent(new Event('submit'));
    await settle(page.fixture);
    expect([value('#in-school'), value('#in-memail'), value('#in-mpass')]).toEqual([
      'Swing Lab',
      'ana@example.com',
      '',
    ]);
    expect(textOf(page.el.querySelector('#in-locale')!)).toContain('Deutsch');
  });
});
