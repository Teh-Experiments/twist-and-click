import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { SettingsApiService } from '../../../../core/settings-api.service';
import { SchoolSettings } from '../../../../core/school.model';
import { SessionService } from '../../../../core/session.service';
import {
  choose,
  fill,
  later,
  mockDialogs,
  mockNotify,
  mockService,
  optionsOf,
  provideTestApp,
  settle,
  submit,
  textOf,
} from '../../../../../testing/providers';
import { schoolSettings } from '../../../../../testing/fixtures';
import { RulesTabComponent, rulesOf } from './rules-tab.component';

const SETTINGS = schoolSettings();

describe('RulesTabComponent', () => {
  async function render(settings: SchoolSettings = SETTINGS, answers: boolean[] = []) {
    const api = mockService(SettingsApiService, {
      save: vi.fn(async (s: Partial<SchoolSettings>) => ({ ...settings, ...s })),
    });
    const notify = mockNotify();
    const dialogs = mockDialogs(...answers);
    TestBed.configureTestingModule({
      imports: [RulesTabComponent],
      providers: [provideTestApp(), api.provider, notify.provider, dialogs.provider],
    });
    const load = vi.spyOn(TestBed.inject(SessionService), 'load').mockResolvedValue();
    const fixture = TestBed.createComponent(RulesTabComponent);
    fixture.componentRef.setInput('settings', settings);
    const saved = vi.fn();
    fixture.componentInstance.saved.subscribe(saved);
    fixture.detectChanges();
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const save = () => el.querySelector<HTMLButtonElement>('button[type="submit"]')!;
    return {
      fixture,
      el,
      api: api.mock,
      notify: notify.mock,
      open: dialogs.mock.open,
      load,
      saved,
      save,
    };
  }

  it('saves the school rules once something changed', async () => {
    const { fixture, el, api, load, notify, saved, save } = await render();
    expect(el.querySelector<HTMLInputElement>('#st-name')!.value).toBe('Swing Lab');
    expect(textOf(el.querySelector('#st-max')!)).toContain('settings.noLimit');
    expect(textOf(el.querySelector('#st-recovery')!)).toContain('settings.noExpiry');
    expect(save().disabled).toBe(true);
    fill(el, '#st-name', 'Swing Lab Norte');
    choose(el, '#st-max', '3');
    choose(el, '#st-recovery', 'count.weeks.one');
    fixture.detectChanges();
    expect(save().disabled).toBe(false);
    submit(el);
    await settle(fixture);
    // Only what changed: another manager may have saved the rest since the page opened.
    expect(api.save).toHaveBeenCalledWith({
      school_name: 'Swing Lab Norte',
      max_absences_per_term: 3,
      recovery_days: 7,
    });
    expect(saved).toHaveBeenCalledWith(expect.objectContaining({ school_name: 'Swing Lab Norte' }));
    expect(load).toHaveBeenCalled();
    expect(notify.success).toHaveBeenCalledWith('common.saved');
    expect(save().disabled).toBe(true);
  });

  it('keeps what is typed while it is saving', async () => {
    const { fixture, el, api, save } = await render();
    const saving = later<SchoolSettings>();
    api.save.mockReturnValueOnce(saving.promise);
    fill(el, '#st-name', 'Swing Lab Norte');
    submit(el);
    await settle(fixture);
    expect(api.save).toHaveBeenCalledWith({ school_name: 'Swing Lab Norte' });
    fill(el, '#st-name', 'Swing Lab Norte y Sur');
    saving.resolve({ ...SETTINGS, school_name: 'Swing Lab Norte' });
    await settle(fixture);
    expect(el.querySelector<HTMLInputElement>('#st-name')!.value).toBe('Swing Lab Norte y Sur');
    expect(save().disabled).toBe(false);
  });

  it('offers open spots from the number of missing the school chooses, while they are on', async () => {
    const { fixture, el, api } = await render();
    expect(textOf(el.querySelector('#st-spots-from')!)).toContain(
      'settings.openSpotsFromCount.one',
    );
    choose(el, '#st-spots-from', 'settings.openSpotsFromCount.other');
    submit(el);
    await settle(fixture);
    expect(api.save).toHaveBeenCalledWith({ open_spots_from: 2 });
  });

  it('does not ask from how many with open spots off', async () => {
    const { el } = await render(schoolSettings({ open_spots_enabled: false }));
    expect(el.querySelector('#st-spots-from')).toBeNull();
  });

  it('switches achievements off, or single families of badges', async () => {
    const { fixture, el, api, save } = await render(
      schoolSettings({ achievement_families_off: ['loyalty'] }),
    );
    const toggle = (id: string) =>
      el.querySelector<HTMLElement>(`#${id}`)!.closest<HTMLElement>('hlm-switch')!;
    const press = (id: string) =>
      (toggle(id).querySelector<HTMLElement>('button, [role="switch"]') ?? toggle(id)).click();
    expect(el.querySelectorAll('[data-testid=families] li').length).toBe(6);

    press('st-family-steady');
    press('st-family-loyalty');
    fixture.detectChanges();
    expect(save().disabled).toBe(false);
    submit(el);
    await settle(fixture);
    expect(api.save).toHaveBeenCalledWith({ achievement_families_off: ['steady'] });
    expect(api.save.mock.calls[0][0]).not.toHaveProperty('families');

    press('st-badges');
    fixture.detectChanges();
    expect(el.querySelector('[data-testid=families]')).toBeNull();
    submit(el);
    await settle(fixture);
    expect(api.save).toHaveBeenLastCalledWith(
      expect.objectContaining({ achievements_enabled: false }),
    );
  });

  it('leaves choosing partners to the school', async () => {
    const { fixture, el, api } = await render();
    const box = el.querySelector<HTMLElement>('#st-partners')!;
    expect(box.getAttribute('aria-checked')).toBe('true');
    box.click();
    fixture.detectChanges();
    submit(el);
    await settle(fixture);
    expect(api.save).toHaveBeenCalledWith(
      expect.objectContaining({ partner_requests_enabled: false }),
    );
  });

  it.each([
    ['#st-waitlist', 'waitlist_join_enabled'],
    ['#st-board', 'bulletin_board_enabled'],
  ])('takes waiting lists or the bulletin board away from students (%s)', async (id, rule) => {
    const { fixture, el, api } = await render();
    const box = el.querySelector<HTMLElement>(id)!;
    expect(box.getAttribute('aria-checked')).toBe('true');
    box.click();
    fixture.detectChanges();
    submit(el);
    await settle(fixture);
    expect(api.save).toHaveBeenCalledWith(expect.objectContaining({ [rule]: false }));
  });

  it('lets students and teachers use two-step login, each with a switch, off at first', async () => {
    const { fixture, el, api } = await render();
    const flip = (id: string) => el.querySelector<HTMLElement>(`#${id}`)!.click();
    const card = el.querySelector<HTMLElement>('[data-testid=two-factor-rules]')!;
    expect(textOf(card)).toContain('settings.twoFactor.hassle');
    flip('st-2fa-teachers');
    fixture.detectChanges();
    submit(el);
    await settle(fixture);
    expect(api.save).toHaveBeenCalledWith({ two_factor_teachers: true });
    flip('st-2fa-students');
    fixture.detectChanges();
    submit(el);
    await settle(fixture);
    expect(api.save).toHaveBeenLastCalledWith(
      expect.objectContaining({ two_factor_students: true }),
    );
  });

  it('can require two-step login of managers, and shows why the server refused', async () => {
    const { fixture, el, api } = await render();
    const flip = () => el.querySelector<HTMLElement>('#st-2fa-managers')!.click();
    expect(textOf(el)).toContain('settings.twoFactor.managersHint');
    flip();
    fixture.detectChanges();
    // The manager has not turned it on in their own profile yet.
    api.save.mockRejectedValueOnce(
      new HttpErrorResponse({
        status: 422,
        error: { errors: { two_factor_managers: ['Turn it on in your profile first.'] } },
      }),
    );
    submit(el);
    await settle(fixture);
    expect(api.save).toHaveBeenCalledWith({ two_factor_managers: true });
    const card = el.querySelector<HTMLElement>('[data-testid=two-factor-rules]')!;
    expect(textOf(card)).toContain('Turn it on in your profile first.');
  });

  it('sets after how many years the data of students who left is deleted, never at first', async () => {
    const { fixture, el, api } = await render();
    expect(optionsOf(el, '#st-erase').slice(0, 3)).toEqual([
      'settings.privacy.never',
      'settings.privacy.years.one',
      'settings.privacy.years.other',
    ]);
    choose(el, '#st-erase', 'settings.privacy.years.one');
    fixture.detectChanges();
    submit(el);
    await settle(fixture);
    expect(api.save).toHaveBeenCalledWith({ erase_former_after_years: 1 });
    expect(rulesOf(schoolSettings({ erase_former_after_years: 5 })).erase_former_after_years).toBe(
      5,
    );
  });

  it('says how many have notifications on, while the school uses them', async () => {
    const people = { on: 3, of: 40 };
    const shown = (el: HTMLElement) => el.querySelector('[data-testid="push-people"]');
    const on = await render({ ...SETTINGS, push_enabled: true, push_people: people });
    expect(shown(on.el)!.textContent).toContain('settings.pushPeople.other');
    TestBed.resetTestingModule();
    const off = await render({ ...SETTINGS, push_enabled: false, push_people: people });
    expect(shown(off.el)).toBeNull();
  });

  it('does not save without a name', async () => {
    const { fixture, el, api } = await render();
    fill(el, '#st-name', '');
    submit(el);
    await settle(fixture);
    expect(api.save).not.toHaveBeenCalled();
    expect(textOf(el)).toContain('validation.required');
  });

  it('shows the server answer under the field, and other errors as a toast', async () => {
    const { fixture, el, api, notify } = await render();
    fill(el, '#st-name', 'X');
    api.save.mockRejectedValueOnce(
      new HttpErrorResponse({ status: 422, error: { errors: { school_name: ['Too short'] } } }),
    );
    submit(el);
    await settle(fixture);
    expect(textOf(el)).toContain('Too short');
    // Changing the field clears the server's answer.
    fill(el, '#st-name', 'Swing Lab Two');
    api.save.mockRejectedValueOnce(new Error('x'));
    submit(el);
    await settle(fixture);
    expect(notify.error).toHaveBeenCalled();
  });

  it('asks before a time zone that moves the classes already held', async () => {
    const { fixture, el, api, save, open } = await render(SETTINGS, [false, true]);
    const pick = async (city: string) => {
      const box = el.querySelector<HTMLInputElement>('#st-tz')!;
      fill(el, '#st-tz', city);
      await settle(fixture);
      box.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
      await settle(fixture);
      submit(el);
      await settle(fixture);
    };
    await pick('new york');
    expect(open.mock.lastCall![1]).toMatchObject({ title: 'settings.timezoneChange.title' });
    expect(api.save).not.toHaveBeenCalled();
    // Still there, to save it after all.
    expect(save().disabled).toBe(false);
    submit(el);
    await settle(fixture);
    expect(api.save).toHaveBeenCalledWith({ timezone: 'America/New_York' });
  });

  it('does not ask when the clocks of the new time zone say the same', async () => {
    const { fixture, el, api, open } = await render();
    fill(el, '#st-tz', 'europe/paris');
    await settle(fixture);
    el.querySelector('#st-tz')!.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }),
    );
    await settle(fixture);
    submit(el);
    await settle(fixture);
    expect(open).not.toHaveBeenCalled();
    expect(api.save).toHaveBeenCalledWith({ timezone: 'Europe/Paris' });
  });

  it('keeps the time zone the school has, even one the browser does not list', async () => {
    const { el } = await render(schoolSettings({ timezone: 'Etc/GMT-1' }));
    expect(el.querySelector<HTMLInputElement>('#st-tz')!.value).toBe('Etc/GMT-1');
  });
});
