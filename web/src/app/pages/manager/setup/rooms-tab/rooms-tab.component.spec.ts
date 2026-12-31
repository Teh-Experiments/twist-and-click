import { TestBed } from '@angular/core/testing';
import { SchoolClockService } from '../../../../core/school-clock.service';
import { ManagerEventsService } from '../../../../core/manager-events.service';
import { SetupApiService } from '../../../../core/setup-api.service';
import { classSummary, room } from '../../../../../testing/fixtures';
import { FORM_REMOVE } from '../../../../shared/form-dialog/form-dialog.component';
import {
  clickButton,
  formDialogs,
  mockDialogs,
  mockNotify,
  mockService,
  provideTestApp,
  settle,
  textOf,
} from '../../../../../testing/providers';
import { RoomsTabComponent } from './rooms-tab.component';

const usage = [
  {
    ...room(),
    classes_count: 3,
    weekly_minutes: 270,
    busiest: { class: classSummary(), enrolled: 15 },
  },
  {
    ...room({ id: 5, name: 'Small room', capacity: null }),
    classes_count: 1,
    weekly_minutes: 60,
    busiest: { class: classSummary(), enrolled: 6 },
  },
  {
    ...room({ id: 6, name: 'Old room', active: false }),
    classes_count: 0,
    weekly_minutes: 0,
    busiest: null,
  },
];

describe('RoomsTabComponent', () => {
  async function render(dialogs = mockDialogs()) {
    const api = mockService(SetupApiService, {
      roomUsage: usage,
      createRoom: room(),
      updateRoom: room(),
      deleteRoom: {},
    });
    const notify = mockNotify();
    TestBed.configureTestingModule({
      imports: [RoomsTabComponent],
      providers: [provideTestApp(), api.provider, dialogs.provider, notify.provider],
    });
    // The school's clock, pinned to a fixed day (UTC midday, so any time zone agrees).
    TestBed.inject(SchoolClockService).now.set(Date.parse('2026-12-19T12:00:00Z'));
    const fixture = TestBed.createComponent(RoomsTabComponent);
    await settle(fixture);
    return {
      fixture,
      el: fixture.nativeElement as HTMLElement,
      page: fixture.componentInstance,
      api: api.mock,
      dialogs: dialogs.mock,
      notify: notify.mock,
    };
  }

  it('shows each room as a card with how it is used', async () => {
    const { el } = await render();
    const cards = [...el.querySelectorAll<HTMLElement>('ul > li')];
    expect(cards.map((c) => c.querySelector('p')?.textContent?.trim())).toEqual([
      'Big room',
      'Small room',
      'Old room',
    ]);
    expect(textOf(cards[0])).toContain('setup.room.places');
    expect(textOf(cards[0])).toContain('count.weeklyClasses.other');
    expect(textOf(cards[0])).toContain('setup.room.hours');
    expect(textOf(cards[0])).toContain('setup.room.busiest');
    expect(cards[0].querySelector('[data-testid=room-fill]')).not.toBe(null);
    expect(cards[0].querySelector('a')?.getAttribute('href')).toBe('/manager/calendar?room=4');
    // No capacity: the busiest class shows how many are enrolled instead.
    expect(textOf(cards[1])).toContain('setup.room.noCapacity');
    expect(textOf(cards[1])).toContain('count.weeklyClasses.one');
    expect(textOf(cards[1])).toContain('setup.room.enrolled');
    expect(cards[1].querySelector('[data-testid=room-fill]')).toBe(null);
    expect(textOf(cards[2])).toContain('setup.inactive');
    expect(textOf(cards[2])).not.toContain('setup.room.busiest');
    expect(textOf(cards[2])).not.toContain('setup.room.hours');
  });

  it('adds a room, says so and loads them again', async () => {
    const { page, api, dialogs, notify } = await render(formDialogs({ name: 'Attic' }));
    await page.add();
    expect(dialogs.open.mock.calls[0][1]).toMatchObject({
      title: 'setup.room.add',
      value: { active: true },
    });
    expect(api.createRoom).toHaveBeenCalledWith({ name: 'Attic' });
    expect(notify.success).toHaveBeenCalledWith('common.saved');
    expect(api.roomUsage).toHaveBeenCalledTimes(2);
  });

  it('changes a room from its card', async () => {
    const { el, fixture, api, notify } = await render(formDialogs({ name: 'Hall' }));
    // The events say the name of their room.
    const old = vi.spyOn(TestBed.inject(ManagerEventsService), 'invalidate');
    clickButton(el, 'common.edit');
    await settle(fixture);
    expect(api.updateRoom).toHaveBeenCalledWith(4, { name: 'Hall' });
    expect(old).toHaveBeenCalled();
    expect(notify.success).toHaveBeenCalledWith('common.saved');
  });

  it('leaves the rooms alone when the form is cancelled', async () => {
    const { page, api } = await render(mockDialogs(undefined, undefined));
    await page.add();
    await page.edit(room());
    expect(api.roomUsage).toHaveBeenCalledTimes(1);
  });

  it('deletes a room from its form, after asking', async () => {
    const { page, api, notify } = await render(mockDialogs(FORM_REMOVE, false, FORM_REMOVE, true));
    await page.edit(room());
    expect(api.deleteRoom).not.toHaveBeenCalled();
    await page.edit(room());
    expect(api.deleteRoom).toHaveBeenCalledWith(4);
    expect(notify.success).toHaveBeenCalledWith('common.deleted');
  });
});
