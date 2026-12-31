import { TestBed } from '@angular/core/testing';
import { schoolSettings } from '../../../../../testing/fixtures';
import {
  choose,
  later,
  mockNotify,
  mockService,
  optionsOf,
  provideTestApp,
  settle,
  submit,
  textOf,
} from '../../../../../testing/providers';
import { recapsList } from '../../../../../testing/recaps.fixtures';
import { RecapsApiService } from '../../../../core/recaps-api.service';
import { SettingsApiService } from '../../../../core/settings-api.service';
import { SchoolSettings } from '../../../../core/school.model';
import { SessionService } from '../../../../core/session.service';
import { RecapsTabComponent } from './recaps-tab.component';

describe('RecapsTabComponent', () => {
  async function render(settings: SchoolSettings = schoolSettings()) {
    const school = mockService(SettingsApiService, {
      save: vi.fn(async (s: Partial<SchoolSettings>) => ({ ...settings, ...s })),
    });
    const api = mockService(RecapsApiService, { list: recapsList() });
    const notify = mockNotify();
    TestBed.configureTestingModule({
      imports: [RecapsTabComponent],
      providers: [provideTestApp(), school.provider, api.provider, notify.provider],
    });
    const load = vi.spyOn(TestBed.inject(SessionService), 'load').mockResolvedValue();
    const fixture = TestBed.createComponent(RecapsTabComponent);
    fixture.componentRef.setInput('settings', settings);
    fixture.componentRef.setInput('open', true);
    const saved = vi.fn();
    fixture.componentInstance.saved.subscribe(saved);
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    document.body.append(el);
    return {
      fixture,
      el,
      load,
      saved,
      school: school.mock,
      api: api.mock,
      notify: notify.mock,
    };
  }

  it('switches recaps on with the days and the space, and leaves the rest as it was', async () => {
    const { fixture, el, school, saved, load, notify } = await render();
    el.querySelector<HTMLElement>('hlm-switch button, hlm-switch [role="switch"]')!.click();
    choose(el, '#rc-days', 'settings.recaps.daysOption');
    choose(el, '#rc-space', '10 GB');
    await settle(fixture);
    submit(el);
    await settle(fixture);
    expect(school.save).toHaveBeenCalledWith(
      // Only its own part: the rules may have changed since the page opened.
      { recaps_enabled: true, recap_days: 30, recap_space_mb: 10_240 },
    );
    expect(saved).toHaveBeenCalled();
    expect(load).toHaveBeenCalled();
    expect(notify.success).toHaveBeenCalledWith('common.saved');
  });

  it('keeps what is chosen while it is saving', async () => {
    const { fixture, el, school } = await render();
    const saving = later<SchoolSettings>();
    school.save.mockReturnValueOnce(saving.promise);
    choose(el, '#rc-space', '10 GB');
    await settle(fixture);
    submit(el);
    fixture.detectChanges();
    choose(el, '#rc-space', '5 GB');
    saving.resolve({ ...schoolSettings(), recap_space_mb: 10_240 });
    await settle(fixture);
    expect(textOf(el.querySelector('#rc-space')!)).toContain('5 GB');
  });

  it('sends only what was changed, so what someone else saved meanwhile stays', async () => {
    const { fixture, el, school } = await render();
    choose(el, '#rc-space', '10 GB');
    await settle(fixture);
    submit(el);
    await settle(fixture);
    expect(school.save).toHaveBeenCalledWith({ recap_space_mb: 10_240 });
  });

  it('can keep the videos with no last day, and says what that means', async () => {
    const { fixture, el, school } = await render();
    expect(textOf(el)).toContain('settings.recaps.daysHint');
    choose(el, '#rc-days', 'settings.recaps.keep');
    await settle(fixture);
    expect(textOf(el)).toContain('settings.recaps.keepHint');
    expect(textOf(el)).not.toContain('settings.recaps.daysHint');
    submit(el);
    await settle(fixture);
    expect(school.save).toHaveBeenCalledWith(expect.objectContaining({ recap_days: null }));
    TestBed.resetTestingModule();
    const kept = await render(schoolSettings({ recap_days: null }));
    expect(textOf(kept.el)).toContain('settings.recaps.keepHint');
  });

  it('offers a space set by hand too', async () => {
    const { el } = await render(schoolSettings({ recap_space_mb: 500 }));
    expect(optionsOf(el, '#rc-space').slice(0, 2)).toEqual(['500 MB', '1 GB']);
  });

  it('draws the videos only while the tab is on screen', async () => {
    const { fixture, el, api } = await render();
    expect(el.querySelector('app-recap-videos')).not.toBeNull();
    fixture.componentRef.setInput('open', false);
    await settle(fixture);
    expect(el.querySelector('app-recap-videos')).toBeNull();
    expect(api.list).toHaveBeenCalledTimes(1);
  });
});
