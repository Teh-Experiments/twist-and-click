import { TestBed } from '@angular/core/testing';
import { schoolSettings } from '../../../../../testing/fixtures';
import {
  choose,
  clickButton,
  mockDialogs,
  mockNotify,
  mockService,
  optionsOf,
  provideTestApp,
  settle,
  submit,
  textOf,
  UNUSED,
} from '../../../../../testing/providers';
import { recap, recapsList } from '../../../../../testing/recaps.fixtures';
import { RecapsApiService } from '../../../../core/recaps-api.service';
import { SettingsApiService } from '../../../../core/settings-api.service';
import { SchoolSettings } from '../../../../core/school.model';
import { SessionService } from '../../../../core/session.service';
import { RecapsTabComponent } from './recaps-tab.component';

describe('RecapsTabComponent', () => {
  const MB = 1024 * 1024;
  const full = recapsList({
    data: [
      recap({ id: 1, size: 20 * MB }),
      recap({ id: 2, size: 90 * MB, file_missing: true, cancelled: true }),
    ],
    space: { used: 4900 * MB, limit: 5120 * MB },
  });

  async function render(
    settings: SchoolSettings = schoolSettings(),
    methods: Record<string, unknown> = {},
    ...answers: unknown[]
  ) {
    const school = mockService(SettingsApiService, {
      saveSettings: vi.fn(async (s: Partial<SchoolSettings>) => ({ ...settings, ...s })),
    });
    const api = mockService(RecapsApiService, { list: full, remove: UNUSED, ...methods });
    const notify = mockNotify();
    TestBed.configureTestingModule({
      imports: [RecapsTabComponent],
      providers: [
        provideTestApp(),
        school.provider,
        api.provider,
        notify.provider,
        mockDialogs(...answers).provider,
      ],
    });
    const load = vi.spyOn(TestBed.inject(SessionService), 'load').mockResolvedValue();
    const fixture = TestBed.createComponent(RecapsTabComponent);
    fixture.componentRef.setInput('settings', settings);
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
    expect(school.saveSettings).toHaveBeenCalledWith(
      // Only its own part: the rules may have changed since the page opened.
      { recaps_enabled: true, recap_days: 30, recap_space_mb: 10_240 },
    );
    expect(saved).toHaveBeenCalled();
    expect(load).toHaveBeenCalled();
    expect(notify.success).toHaveBeenCalledWith('common.saved');
  });

  it('sends only what was changed, so what someone else saved meanwhile stays', async () => {
    const { fixture, el, school } = await render();
    choose(el, '#rc-space', '10 GB');
    await settle(fixture);
    submit(el);
    await settle(fixture);
    expect(school.saveSettings).toHaveBeenCalledWith({ recap_space_mb: 10_240 });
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
    expect(school.saveSettings).toHaveBeenCalledWith(expect.objectContaining({ recap_days: null }));
    TestBed.resetTestingModule();
    const kept = await render(schoolSettings({ recap_days: null }));
    expect(textOf(kept.el)).toContain('settings.recaps.keepHint');
  });

  it('offers a space set by hand too', async () => {
    const { el } = await render(schoolSettings({ recap_space_mb: 500 }));
    expect(optionsOf(el, '#rc-space').slice(0, 2)).toEqual(['500 MB', '1 GB']);
  });

  it('lists the videos from the largest down, with the space they take', async () => {
    const { el } = await render();
    const rows = [...el.querySelectorAll('[data-testid="recap-videos"] li')].map((li) =>
      textOf(li as HTMLElement),
    );
    expect(rows[0]).toContain('90 MB');
    expect(rows[0]).toContain('recaps.fileMissingShort');
    expect(rows[0]).toContain('calendar.cancelled');
    expect(rows[1]).not.toContain('calendar.cancelled');
    expect(rows[1]).toContain('20 MB');
    expect(el.querySelector('app-meter .bg-warning')).not.toBeNull();
  });

  it('deletes one after asking', async () => {
    const { fixture, el, api, notify } = await render(schoolSettings(), {}, false, true, true);
    clickButton(el, 'settings.recaps.deleteOf');
    await settle(fixture);
    expect(api.remove).not.toHaveBeenCalled();
    clickButton(el, 'settings.recaps.deleteOf');
    await settle(fixture);
    expect(api.remove).toHaveBeenCalledWith(2);
    api.remove.mockRejectedValueOnce(new Error('x'));
    clickButton(el, 'settings.recaps.deleteOf');
    await settle(fixture);
    expect(notify.error).toHaveBeenCalled();
    expect(api.list).toHaveBeenCalledTimes(3);
  });

  it('says when there are no videos, and when they cannot be loaded', async () => {
    const { el } = await render(schoolSettings(), {
      list: recapsList({ data: [], space: { used: 0, limit: 5120 * MB } }),
    });
    expect(textOf(el)).toContain('settings.recaps.noVideos');
    TestBed.resetTestingModule();
    const failed = await render(schoolSettings(), {
      list: vi.fn().mockRejectedValue(new Error('x')),
    });
    expect(textOf(failed.el)).toContain('common.loadFailed');
  });
});
