import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { SettingsApiService } from '../../../core/settings-api.service';
import { SystemApiService } from '../../../core/system-api.service';
import { StaffApiService } from '../../../core/staff-api.service';
import { SchoolSettings } from '../../../core/school.model';
import { SessionService } from '../../../core/session.service';
import { skinList } from '../../../../testing/skins.fixtures';
import { SkinsApiService } from '../../../core/skins-api.service';
import { health, outboxList, schoolSettings, systemInfo } from '../../../../testing/fixtures';
import {
  clickButton,
  fill,
  formDialogs,
  mockNotify,
  mockService,
  mockServices,
  provideTestApp,
  settle,
  textOf,
} from '../../../../testing/providers';
import { SettingsComponent } from './settings.component';

type Page = SettingsComponent & { select(s: string): void };

const SETTINGS = schoolSettings();

describe('SettingsComponent', () => {
  async function render(section?: string, over: Record<string, unknown> = {}) {
    const api = mockServices([SettingsApiService, SystemApiService, StaffApiService], {
      get: { ...SETTINGS },
      system: systemInfo(),
      save: vi.fn(async (s: Partial<SchoolSettings>) => ({ ...SETTINGS, ...s })),
      removeDemoData: {},
      managers: { data: [] },
      outbox: outboxList(),
      health: health(),
      activity: [],
      backups: [],
      ...over,
    });
    const skins = mockService(SkinsApiService, { list: skinList() });
    const notify = mockNotify();
    TestBed.configureTestingModule({
      imports: [SettingsComponent],
      providers: [
        provideTestApp(),
        api.provider,
        skins.provider,
        notify.provider,
        formDialogs({ current_password: 'secret' }).provider,
      ],
    });
    vi.spyOn(TestBed.inject(SessionService), 'load').mockResolvedValue();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const fixture = TestBed.createComponent(SettingsComponent);
    if (section) fixture.componentRef.setInput('section', section);
    fixture.detectChanges();
    await settle(fixture);
    return {
      fixture,
      el: fixture.nativeElement as HTMLElement,
      page: fixture.componentInstance as Page,
      api: api.mock,
      notify: notify.mock,
      navigate,
    };
  }

  beforeEach(() => vi.clearAllMocks());

  it('opens on the school rules and keeps the section in the address', async () => {
    const { el, page, navigate } = await render();
    expect(el.querySelector<HTMLInputElement>('#st-name')!.value).toBe('Swing Lab');
    page.select('rules');
    expect(navigate).not.toHaveBeenCalled();
    page.select('system');
    expect(navigate).toHaveBeenCalledWith([], {
      queryParams: { section: 'system', outbox: null },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  });

  it('keeps the rules not saved yet while another section saves its own part', async () => {
    const { fixture, el, api } = await render();
    fill(el, '#st-name', 'Swing Lab Norte');
    fixture.componentRef.setInput('section', 'appearance');
    await settle(fixture);
    const appearance = el.querySelector<HTMLElement>('app-appearance-tab')!;
    clickButton(appearance, '#be123c');
    await settle(fixture);
    clickButton(appearance, 'common.save');
    await settle(fixture);
    const sent = api.save.mock.lastCall![0];
    expect(sent).toMatchObject({ accent_color: '#be123c' });
    expect(sent).not.toHaveProperty('school_name');
    expect(el.querySelector<HTMLInputElement>('#st-name')!.value).toBe('Swing Lab Norte');
  });

  it('shows the email and system sections, and the system after removing the demo', async () => {
    const { fixture, el, api } = await render('system', {
      system: vi
        .fn()
        .mockResolvedValueOnce(systemInfo())
        .mockResolvedValue(systemInfo({ demo_data: false })),
    });
    expect(textOf(el)).toContain('settings.system.removeDemo');
    clickButton(el, 'settings.system.removeDemo');
    await settle(fixture);
    expect(api.removeDemoData).toHaveBeenCalled();
    expect(textOf(el)).not.toContain('settings.system.removeDemo');
    fixture.componentRef.setInput('section', 'email');
    await settle(fixture);
    expect(el.querySelector<HTMLInputElement>('#ml-host')!.value).toBe('smtp.example.com');
  });

  it('asks for what a section lists only when it is opened', async () => {
    const { fixture, api } = await render();
    expect(api.managers).not.toHaveBeenCalled();
    expect(api.health).not.toHaveBeenCalled();
    expect(api.outbox).not.toHaveBeenCalled();
    for (const section of ['managers', 'system', 'email', 'managers']) {
      fixture.componentRef.setInput('section', section);
      await settle(fixture);
    }
    expect(api.managers).toHaveBeenCalledTimes(2);
    expect(api.health).toHaveBeenCalledTimes(1);
    expect(api.outbox).toHaveBeenCalledTimes(1);
  });

  it('keeps what is typed in System while another section is open', async () => {
    const { fixture, el } = await render('system');
    const source = () => el.querySelector<HTMLInputElement>('app-source-card input')!;
    fill(el, 'app-source-card input', 'https://example.com/code');
    fixture.componentRef.setInput('section', 'rules');
    await settle(fixture);
    fixture.componentRef.setInput('section', 'system');
    await settle(fixture);
    expect(source().value).toBe('https://example.com/code');
  });

  it('reports a failed load', async () => {
    const { el } = await render(undefined, {
      get: vi.fn().mockRejectedValue(new Error('x')),
    });
    expect(textOf(el)).toContain('common.loadFailed');
    expect(el.querySelector('#st-name')).toBeNull();
  });

  it.each(['rules', 'recaps', 'appearance', 'email', 'system'])(
    'offers to try again in %s when it could not be loaded',
    async (section) => {
      const { fixture, el } = await render(section, {
        get: vi
          .fn()
          .mockRejectedValueOnce(new Error('x'))
          .mockResolvedValue({ ...SETTINGS }),
        system: vi.fn().mockRejectedValueOnce(new Error('x')).mockResolvedValue(systemInfo()),
      });
      // Each section offers it on its own: the hidden ones are in the page too.
      clickButton(
        el.querySelector<HTMLElement>('[role=tabpanel]:not([hidden])') ?? el,
        'common.tryAgain',
      );
      await settle(fixture);
      expect(el.querySelector(`app-${section}-tab`)).not.toBeNull();
    },
  );
});
