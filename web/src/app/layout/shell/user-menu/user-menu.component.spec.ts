import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { HlmDropdownMenuImports } from '@spartan-ng/helm/dropdown-menu';
import { User } from '../../../core/session.model';
import { HomeScreenService } from '../../../core/home-screen.service';
import { LanguageService } from '../../../core/language.service';
import { NotifyService } from '../../../core/notify.service';
import { SessionService } from '../../../core/session.service';
import { ThemeService } from '../../../core/theme.service';
import { manager, studentUser } from '../../../../testing/fixtures';
import { provideTestApp, settle } from '../../../../testing/providers';
import { InstallAppService } from '../../../shared/install-app/install-app.service';
import { UserMenuComponent } from './user-menu.component';

@Component({
  imports: [HlmDropdownMenuImports, UserMenuComponent],
  template: `
    <button [hlmDropdownMenuTrigger]="menu">Me</button>
    <ng-template #menu><app-user-menu /></ng-template>
  `,
})
class Host {}

describe('UserMenuComponent', () => {
  async function open(user: User, phone = false) {
    TestBed.configureTestingModule({ imports: [Host], providers: [provideTestApp()] });
    vi.spyOn(TestBed.inject(HomeScreenService), 'way').mockReturnValue(phone ? 'menu' : null);
    const session = TestBed.inject(SessionService);
    session.user.set(user);
    session.school.set({
      name: 'Swing',
      timezone: 'Europe/Madrid',
      locale: 'es',
      contact: { phone: '600', email: null },
    });
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    fixture.nativeElement.querySelector('button').click();
    await settle(fixture);
    const items = () => [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')];
    const item = (text: string) => items().find((i) => i.textContent?.includes(text));
    return { item, session };
  }

  /** The texts of a language arrive when it is chosen. */
  function shows(code: string) {
    const language = TestBed.inject(LanguageService);
    vi.spyOn(language, 'use').mockImplementation(async () => {
      language.current.set(code);
      return true;
    });
  }

  it('leads to the profile and to how to reach the school, which a manager knows', async () => {
    const { item } = await open(studentUser);
    expect(item('nav.profile')!.getAttribute('href')).toBe('/profile');
    expect(item('contact.title')!.getAttribute('href')).toBe('/profile#contact');
    TestBed.resetTestingModule();
    expect((await open(manager)).item('contact.title')).toBeUndefined();
  });

  it('installs the app on a phone', async () => {
    const { item } = await open(studentUser, true);
    const install = vi.spyOn(TestBed.inject(InstallAppService), 'install').mockResolvedValue();
    item('installApp.action')!.click();
    expect(install).toHaveBeenCalled();
    TestBed.resetTestingModule();
    expect((await open(studentUser)).item('installApp.action')).toBeUndefined();
  });

  it('changes the theme', async () => {
    const { item } = await open(studentUser);
    const setMode = vi.spyOn(TestBed.inject(ThemeService), 'setMode');
    item('theme.dark')!.click();
    expect(setMode).toHaveBeenCalledWith('dark');
  });

  it('offers no theme when the school set one for everyone', async () => {
    const { item } = await open(studentUser);
    TestBed.inject(ThemeService).lock.set('dark');
    TestBed.tick();
    expect(item('theme.dark')).toBeUndefined();
    expect(item('nav.logout')).toBeDefined();
  });

  it('changes the language, each with its flag', async () => {
    const { item } = await open(studentUser);
    const flag = (text: string) => item(text)!.querySelector('ng-icon svg')!.innerHTML;
    expect(flag('Español')).toContain('flag-spain');
    expect(flag('English')).toContain('flag-united-kingdom');
    expect(flag('Français')).toContain('flag-france');
    expect(flag('Deutsch')).toContain('flag-germany');
    const use = vi.spyOn(TestBed.inject(LanguageService), 'use').mockResolvedValue(true);
    const save = vi.spyOn(TestBed.inject(SessionService), 'saveLocale');
    item('Français')!.click();
    expect(use).toHaveBeenCalledWith('fr');
    await new Promise((r) => setTimeout(r));
    // They follow the device's language: nothing to change in the profile.
    expect(save).not.toHaveBeenCalled();
  });

  it('changes the language chosen in the profile too, which comes first', async () => {
    const { item, session } = await open({ ...studentUser, locale: 'es' });
    shows('fr');
    const save = vi.spyOn(session, 'saveLocale').mockResolvedValue();
    item('Français')!.click();
    await new Promise((r) => setTimeout(r));
    expect(save).toHaveBeenCalledWith('fr');
  });

  it('leaves the profile alone when the texts of the language do not come', async () => {
    const { item, session } = await open({ ...studentUser, locale: 'es' });
    // The page stays in Spanish.
    vi.spyOn(TestBed.inject(LanguageService), 'use').mockResolvedValue(false);
    const save = vi.spyOn(session, 'saveLocale');
    item('Français')!.click();
    await new Promise((r) => setTimeout(r));
    expect(save).not.toHaveBeenCalled();
  });

  it('says when the profile could not be changed', async () => {
    const { item, session } = await open({ ...studentUser, locale: 'es' });
    shows('de');
    const failure = new Error('x');
    vi.spyOn(session, 'saveLocale').mockRejectedValue(failure);
    const error = vi.spyOn(TestBed.inject(NotifyService), 'error').mockReturnValue();
    item('Deutsch')!.click();
    await new Promise((r) => setTimeout(r));
    expect(error).toHaveBeenCalledWith(failure);
  });

  it('logs out and goes to the login page', async () => {
    const { item, session } = await open(studentUser);
    const logout = vi.spyOn(session, 'logout').mockResolvedValue();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    item('nav.logout')!.click();
    await new Promise((r) => setTimeout(r));
    expect(logout).toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith('/login');
  });
});
