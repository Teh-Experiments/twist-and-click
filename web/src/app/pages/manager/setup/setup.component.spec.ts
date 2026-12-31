import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { HolidaysApiService } from '../../../core/holidays-api.service';
import { SetupApiService } from '../../../core/setup-api.service';
import { discipline, holiday, room, term } from '../../../../testing/fixtures';
import {
  clickButton,
  mockDialogs,
  mockNotify,
  mockService,
  provideTestApp,
  settle,
  textOf,
} from '../../../../testing/providers';
import { SetupComponent } from './setup.component';

describe('SetupComponent', () => {
  async function render(tab?: string) {
    const api = mockService(SetupApiService, {
      disciplineUsage: [discipline()],
      roomUsage: [{ ...room(), classes_count: 0, weekly_minutes: 0, busiest: null }],
      terms: [term()],
    });
    const holidays = mockService(HolidaysApiService, { list: [holiday()] });
    TestBed.configureTestingModule({
      imports: [SetupComponent],
      providers: [
        provideTestApp(),
        api.provider,
        holidays.provider,
        mockDialogs().provider,
        mockNotify().provider,
      ],
    });
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const fixture = TestBed.createComponent(SetupComponent);
    if (tab) fixture.componentRef.setInput('tab', tab);
    await settle(fixture);
    return { el: fixture.nativeElement as HTMLElement, api: api.mock, navigate };
  }

  it.each([
    [undefined, 'Lindy Hop'],
    ['nope', 'Lindy Hop'],
    ['rooms', 'Big room'],
    ['terms', 'Autumn'],
    ['holidays', 'Christmas'],
  ])('with %s in the address opens the tab that shows %s', async (tab, text) => {
    expect(textOf((await render(tab)).el)).toContain(text);
  });

  it('loads only the open tab', async () => {
    const { api } = await render('rooms');
    expect(api.roomUsage).toHaveBeenCalled();
    expect(api.disciplineUsage).not.toHaveBeenCalled();
  });

  it('keeps the chosen tab in the address', async () => {
    const { el, navigate } = await render('terms');
    clickButton(el, 'setup.tabs.terms');
    expect(navigate).not.toHaveBeenCalled();
    clickButton(el, 'setup.tabs.holidays');
    expect(navigate).toHaveBeenCalledWith([], {
      queryParams: { tab: 'holidays' },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  });
});
