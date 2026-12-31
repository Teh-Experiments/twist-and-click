import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { LanguageService } from '../../core/language.service';
import { User } from '../../core/session.model';
import { SessionService } from '../../core/session.service';
import { ThemeService } from '../../core/theme.service';
import { StudentApiService } from '../../core/student-api.service';
import { manager, studentUser } from '../../../testing/fixtures';
import { myLevels } from '../../../testing/progress.fixtures';
import { teacherUser } from '../../../testing/teacher.fixtures';
import {
  clickButton,
  fill,
  mockNotify,
  provideTestApp,
  settle,
  textOf,
  later,
} from '../../../testing/providers';
import { DialogService } from '../../shared/dialog.service';
import { UnsavedService } from '../../shared/unsaved/unsaved.service';
import { ProfileComponent } from './profile.component';
import { ProfileApiService } from '../../core/profile-api.service';

describe('ProfileComponent', () => {
  const calendarLink = vi.fn(async () => ({ url: 'https://s/x.ics' }));
  const profile = { saveDetails: vi.fn(), savePassword: vi.fn() };

  async function render(user = manager) {
    const notify = mockNotify();
    TestBed.configureTestingModule({
      imports: [ProfileComponent],
      providers: [
        provideTestApp(),
        notify.provider,
        { provide: ProfileApiService, useValue: profile },
        {
          provide: StudentApiService,
          useValue: {
            calendarLink,
            levels: async () => myLevels(),
          },
        },
      ],
    });
    const session = TestBed.inject(SessionService);
    session.user.set(user);
    const router = TestBed.inject(Router);
    vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    const use = vi.spyOn(TestBed.inject(LanguageService), 'use').mockResolvedValue(true);
    const fixture = TestBed.createComponent(ProfileComponent);
    fixture.detectChanges();
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const forms = el.querySelectorAll('form');
    return { fixture, el, session, router, use, notify: notify.mock, forms };
  }

  beforeEach(() => vi.clearAllMocks());

  it('shows who is signed in, as a manager or a student', async () => {
    const { el } = await render();
    const card = el.querySelector<HTMLElement>('[data-testid=identity]')!;
    expect(textOf(card)).toContain('Ana Gil');
    expect(textOf(card)).toContain('ana@example.com');
    expect(textOf(card)).toContain('profile.roleManager');
    expect(card.querySelector('[aria-hidden=true]')?.textContent?.trim()).toBe('AG');
    TestBed.resetTestingModule();
    const student = await render(studentUser);
    expect(textOf(student.el.querySelector<HTMLElement>('[data-testid=identity]')!)).toContain(
      'profile.roleStudent',
    );
    TestBed.resetTestingModule();
    const teacher = await render(teacherUser);
    expect(textOf(teacher.el.querySelector<HTMLElement>('[data-testid=identity]')!)).toContain(
      'profile.roleTeacher',
    );
  });

  it('lays the cards out in two columns for everyone', async () => {
    const { el } = await render(studentUser);
    expect(el.querySelector('.page')!.className).not.toContain('max-w');
    expect(el.querySelector('.lg\\:grid-cols-2')!.children.length).toBe(2);
  });

  it('shows a student their levels in short, and nobody else any', async () => {
    const { el } = await render(studentUser);
    const levels = el.querySelector<HTMLElement>('app-my-levels [data-testid=my-levels]')!;
    expect(textOf(levels)).toContain('levels.title');
    expect(levels.querySelectorAll('[data-testid=role-level]').length).toBe(3);
    // The short version: where they stand, not how they got there.
    expect(levels.querySelector('[data-testid=path]')).toBe(null);
    expect(levels.querySelector('a')!.getAttribute('href')).toBe('/student/progress');
    // On a phone what they came to change goes first.
    expect(el.querySelector('app-my-levels')!.className).toContain('max-lg:order-6');
    expect(el.querySelector('#p-name')!.closest('section')!.className).toContain('max-lg:order-1');
    TestBed.resetTestingModule();
    expect((await render()).el.querySelector('app-my-levels')).toBe(null);
    TestBed.resetTestingModule();
    expect((await render(teacherUser)).el.querySelector('app-my-levels')).toBe(null);
  });

  it('offers two-step login to whoever may turn it on or still has it on', async () => {
    const shows = async (user: User) => {
      TestBed.resetTestingModule();
      return !!(await render(user)).el.querySelector('app-two-factor');
    };
    expect(await shows(manager)).toBe(true);
    expect(await shows(studentUser)).toBe(false);
    expect(await shows({ ...studentUser, two_factor_allowed: true })).toBe(true);
    // The school stopped allowing it: whoever has it on can still turn it off.
    expect(await shows({ ...teacherUser, two_factor: true })).toBe(true);
  });

  it('tells a manager that the school asks for two-step login, until it is on', async () => {
    const banner = (el: HTMLElement) => el.querySelector('[data-testid="two-step-required"]');
    expect(banner((await render()).el)).toBeNull();
    TestBed.resetTestingModule();
    const { el } = await render({ ...manager, two_factor_required: true });
    expect(banner(el)!.textContent).toContain('profile.twoFactor.required');
    expect(el.querySelector('app-two-factor')).not.toBeNull();
  });

  it('fills in the current details', async () => {
    const { el } = await render();
    expect(el.querySelector<HTMLInputElement>('#p-name')!.value).toBe('Ana Gil');
    expect(el.querySelector<HTMLInputElement>('#p-email')!.value).toBe('ana@example.com');
  });

  it('saves the details and switches to the chosen language', async () => {
    profile.saveDetails.mockResolvedValue({ ...manager, name: 'Ana María', locale: 'en' });
    const { fixture, el, forms, session, use, notify } = await render();
    fill(el, '#p-name', 'Ana María');
    forms[0].dispatchEvent(new Event('submit'));
    await settle(fixture);
    // Not the rest, which another tab may have changed since.
    expect(profile.saveDetails).toHaveBeenCalledWith({ name: 'Ana María' });
    expect(session.user()?.name).toBe('Ana María');
    expect(use).toHaveBeenCalledWith('en');
    expect(notify.success).toHaveBeenCalledWith('common.saved');
  });

  it('asks for the password only when the email changes', async () => {
    profile.saveDetails.mockResolvedValue({ ...manager, email: 'ana.gil@example.com' });
    const { fixture, el, forms } = await render();
    expect(el.querySelector('#p-email-pass')).toBeNull();
    fill(el, '#p-email', 'ana.gil@example.com');
    fixture.detectChanges();
    expect(textOf(el)).toContain('profile.emailPasswordHelp');
    forms[0].dispatchEvent(new Event('submit'));
    await settle(fixture);
    expect(profile.saveDetails).not.toHaveBeenCalled();
    fill(el, '#p-email-pass', 'Old-pass-1');
    forms[0].dispatchEvent(new Event('submit'));
    await settle(fixture);
    expect(profile.saveDetails).toHaveBeenCalledWith({
      email: 'ana.gil@example.com',
      current_password: 'Old-pass-1',
    });
    expect(el.querySelector('#p-email-pass')).toBeNull();
  });

  it('keeps the language when the user has none of their own', async () => {
    profile.saveDetails.mockResolvedValue({ ...manager, locale: null });
    const { fixture, forms, use } = await render({ ...manager, locale: null });
    forms[0].dispatchEvent(new Event('submit'));
    await settle(fixture);
    expect(use).not.toHaveBeenCalled();
  });

  it('does not save empty details', async () => {
    const { fixture, el, forms } = await render();
    fill(el, '#p-name', '');
    forms[0].dispatchEvent(new Event('submit'));
    await settle(fixture);
    expect(profile.saveDetails).not.toHaveBeenCalled();
  });

  it('changes the password and clears the form', async () => {
    profile.savePassword.mockResolvedValue({});
    const { fixture, el, forms, notify } = await render();
    fill(el, '#p-current', 'oldpassword');
    fill(el, '#p-new', 'New-password-1');
    fill(el, '#p-confirm', 'New-password-1');
    forms[1].dispatchEvent(new Event('submit'));
    await settle(fixture);
    expect(profile.savePassword).toHaveBeenCalledWith({
      current_password: 'oldpassword',
      password: 'New-password-1',
      password_confirmation: 'New-password-1',
    });
    expect(el.querySelector<HTMLInputElement>('#p-new')!.value).toBe('');
    expect(notify.success).toHaveBeenCalledWith('auth.passwordSaved');
  });

  it('shows the new calendar link once the password has changed, which stops the old one', async () => {
    profile.savePassword.mockResolvedValue({});
    const { fixture, el, forms } = await render(studentUser);
    calendarLink.mockResolvedValueOnce({ url: 'https://s/new.ics' });
    fill(el, '#p-current', 'oldpassword');
    fill(el, '#p-new', 'New-password-1');
    fill(el, '#p-confirm', 'New-password-1');
    forms[1].dispatchEvent(new Event('submit'));
    await settle(fixture);
    expect(calendarLink).toHaveBeenCalledTimes(2);
    expect(el.querySelector('app-calendar-link')!.innerHTML).toContain('new.ics');
  });

  it('keeps what is typed while the details are being saved', async () => {
    const saving = later<unknown>();
    profile.saveDetails.mockReturnValueOnce(saving.promise);
    const { fixture, el, forms } = await render();
    fill(el, '#p-name', 'Ana María');
    forms[0].dispatchEvent(new Event('submit'));
    fixture.detectChanges();
    fill(el, '#p-name', 'Ana María Gil');
    saving.resolve({ ...manager, name: 'Ana María', locale: 'en' });
    await settle(fixture);
    expect(el.querySelector<HTMLInputElement>('#p-name')!.value).toBe('Ana María Gil');
    profile.saveDetails.mockResolvedValue({ ...manager, name: 'Ana María Gil', locale: 'en' });
    forms[0].dispatchEvent(new Event('submit'));
    await settle(fixture);
    expect(profile.saveDetails).toHaveBeenLastCalledWith({ name: 'Ana María Gil' });
  });

  it('needs every password field, and shows errors', async () => {
    profile.savePassword.mockRejectedValue(new Error('wrong'));
    const { fixture, el, forms, notify } = await render();
    forms[1].dispatchEvent(new Event('submit'));
    await settle(fixture);
    expect(profile.savePassword).not.toHaveBeenCalled();
    fill(el, '#p-current', 'oldpassword');
    fill(el, '#p-new', 'New-password-1');
    fill(el, '#p-confirm', 'New-password-1');
    forms[1].dispatchEvent(new Event('submit'));
    await settle(fixture);
    expect(notify.error).toHaveBeenCalled();
  });

  it('refuses a weak or unrepeated new password', async () => {
    const { fixture, el, forms } = await render();
    fill(el, '#p-current', 'oldpassword');
    fill(el, '#p-new', 'newpassword');
    fill(el, '#p-confirm', 'newpassword');
    forms[1].dispatchEvent(new Event('submit'));
    await settle(fixture);
    expect(el.querySelector('#p-new-rules li.text-destructive')).not.toBeNull();
    fill(el, '#p-new', 'New-password-1');
    fill(el, '#p-confirm', 'Other-password-1');
    forms[1].dispatchEvent(new Event('submit'));
    await settle(fixture);
    expect(textOf(el)).toContain('auth.passwordMismatch');
    expect(profile.savePassword).not.toHaveBeenCalled();
  });

  it('switches the appearance', async () => {
    const { fixture, el } = await render();
    const theme = TestBed.inject(ThemeService);
    const setMode = vi.spyOn(theme, 'setMode');
    clickButton(el, 'theme.dark');
    await settle(fixture);
    expect(setMode).toHaveBeenCalledWith('dark');
    // Nothing to switch once the school sets one mode for everyone.
    theme.lock.set('light');
    await settle(fixture);
    expect(el.querySelector('[data-testid="theme"]')).toBeNull();
  });

  it('shows the calendar link to students only', async () => {
    expect((await render()).el.querySelector('app-calendar-link')).toBeNull();
    TestBed.resetTestingModule();
    expect((await render(studentUser)).el.querySelector('app-calendar-link')).not.toBeNull();
  });

  it('logs out', async () => {
    const { fixture, el, session, router } = await render();
    const logout = vi.spyOn(session, 'logout').mockResolvedValue();
    clickButton(el, 'nav.logout');
    await settle(fixture);
    expect(logout).toHaveBeenCalled();
    expect(router.navigateByUrl).toHaveBeenCalledWith('/login');
  });

  it('asks before typed details are lost, until they are saved', async () => {
    const { fixture, el, forms } = await render();
    const unsaved = TestBed.inject(UnsavedService);
    const asked = vi.spyOn(TestBed.inject(DialogService), 'open').mockResolvedValue(false);
    fill(el, '#p-name', 'Ana María');
    await settle(fixture);
    expect(await unsaved.mayLeave()).toBe(false);
    profile.saveDetails.mockResolvedValue({ ...manager, name: 'Ana María', locale: 'en' });
    forms[0].dispatchEvent(new Event('submit'));
    await settle(fixture);
    expect(await unsaved.mayLeave()).toBe(true);
    expect(asked).toHaveBeenCalledOnce();
  });
});
