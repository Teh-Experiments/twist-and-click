import { notFoundError } from '../../../../../testing/auth.fixtures';
import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { eventDate, schoolEvent } from '../../../../../testing/events.fixtures';
import { room } from '../../../../../testing/fixtures';
import {
  clickButton,
  fill,
  formDialogs,
  mockDialogs,
  mockNotify,
  mockService,
  provideTestApp,
  settle,
  textOf,
  UNUSED,
  StandIns,
  later,
} from '../../../../../testing/providers';
import { EventsApiService } from '../../../../core/events-api.service';
import { EventState, SchoolEvent } from '../../../../core/models/event.model';
import { SetupApiService } from '../../../../core/setup-api.service';
import { SchoolClockService } from '../../../../core/school-clock.service';
import { UnsavedService } from '../../../../shared/unsaved/unsaved.service';
import { EventEditComponent } from './event-edit.component';

describe('EventEditComponent', () => {
  async function render(
    opts: {
      id?: string;
      event?: SchoolEvent;
      one?: StandIns<EventsApiService>['one'];
      rooms?: StandIns<SetupApiService>['rooms'];
      dialogs?: { provider: unknown };
    } = {},
  ) {
    const saved = ({ name, state }: { name?: string; state?: EventState }) => ({
      data: schoolEvent({ id: 9, ...(name ? { name } : {}), ...(state ? { state } : {}) }),
      emailed: 0,
    });
    const api = mockService(EventsApiService, {
      one: opts.one ?? { data: opts.event ?? schoolEvent() },
      create: vi.fn((body) => Promise.resolve(saved(body))),
      update: vi.fn((_id, body) => Promise.resolve(saved(body))),
      duplicate: { data: schoolEvent({ id: 12, name: 'Copy', state: 'draft', dates: [] }) },
      remove: undefined,
      conflicts: { data: [] },
    });
    const school = mockService(SetupApiService, {
      rooms: opts.rooms ?? [room({ id: 1, name: 'Main room' }), room({ id: 2, name: 'Small' })],
    });
    const notify = mockNotify();
    TestBed.configureTestingModule({
      imports: [EventEditComponent],
      providers: [
        provideTestApp(),
        api.provider,
        school.provider,
        notify.provider,
        (opts.dialogs ?? mockDialogs()).provider as never,
      ],
    });
    TestBed.inject(SchoolClockService).now.set(Date.parse('2026-12-14T12:00:00Z'));
    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const navigateByUrl = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    const fixture = TestBed.createComponent(EventEditComponent);
    if (opts.id) fixture.componentRef.setInput('id', opts.id);
    fixture.detectChanges();
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    return { fixture, el, api: api.mock, notify: notify.mock, navigate, navigateByUrl };
  }

  it('starts a new event in the first room and saves it as a draft', async () => {
    const { el, fixture, api, notify, navigate } = await render();
    expect(textOf(el)).toContain('events.form.publish');
    fill(el, '#ev-name', 'Balboa workshop');
    fixture.detectChanges();
    expect(textOf(el.querySelector('aside')!)).toContain('Balboa workshop');
    clickButton(el, 'events.form.saveDraft');
    await settle(fixture);
    expect(api.create).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'Balboa workshop', state: 'draft', room_id: 1, dates: [] }),
    );
    expect(notify.success).toHaveBeenCalledWith('common.saved', { n: 0 });
    expect(navigate).toHaveBeenCalledWith(['/manager/events', 9], { replaceUrl: true });
  });

  it('needs a name before saving', async () => {
    const { el, fixture, api } = await render();
    clickButton(el, 'events.form.publish');
    await settle(fixture);
    expect(api.create).not.toHaveBeenCalled();
  });

  it('goes to the first field to fix, found here or by the server', async () => {
    const { el, fixture, api } = await render({
      id: '7',
      event: schoolEvent({ dates: [eventDate({ starts_at: '21:00', ends_at: null })] }),
    });
    document.body.append(el);
    clickButton(el, 'common.save');
    await settle(fixture);
    expect(api.update).not.toHaveBeenCalled();
    expect(document.activeElement?.id).toBe('ed-to-0');

    fill(el, '#ed-to-0', '23:00');
    api.update.mockRejectedValueOnce(
      new HttpErrorResponse({
        status: 422,
        error: { errors: { link_url: ['Not an address'], tagline: ['Too long'] } },
      }),
    );
    clickButton(el, 'common.save');
    await settle(fixture);
    expect(document.activeElement?.id).toBe('ev-tagline');
    expect(textOf(el)).toContain('Not an address');
    el.remove();
  });

  it('starts outside the school when it has no rooms', async () => {
    const { el } = await render({ rooms: [] });
    expect(el.querySelector('#ev-venue')).not.toBeNull();
    expect(el.querySelector('#ev-room')).toBeNull();
  });

  it('edits a published event, emails the students when ticked, and cancels it once sure', async () => {
    const dialogs = mockDialogs(false, true);
    const { el, fixture, api, notify, navigate } = await render({
      id: '7',
      dialogs,
    });
    expect(api.one).toHaveBeenCalledWith(7);
    expect(el.querySelector<HTMLInputElement>('#ev-name')!.value).toBe('Friday social');
    api.update.mockResolvedValueOnce({ data: schoolEvent(), emailed: 12 });
    el.querySelector<HTMLButtonElement>('#ev-notify')?.click();
    fixture.detectChanges();
    clickButton(el, 'common.save');
    await settle(fixture);
    expect(api.update.mock.calls[0][0]).toBe(7);
    // Another manager may have cancelled it since: only its own buttons change the state.
    expect(api.update.mock.calls[0][1]).not.toHaveProperty('state');
    expect(notify.success).toHaveBeenCalledWith('events.form.savedTold', { n: 12 });
    expect(navigate).not.toHaveBeenCalled();

    clickButton(el, 'events.form.cancelEvent');
    await settle(fixture);
    expect(api.update).toHaveBeenCalledTimes(1);

    // What is on the form and not saved is not sent with it, nor stops it.
    fill(el, '#ev-name', '');
    clickButton(el, 'events.form.cancelEvent');
    await settle(fixture);
    expect(api.update).toHaveBeenLastCalledWith(7, { state: 'cancelled', notify: false });
    expect(el.querySelector<HTMLInputElement>('#ev-name')!.value).toBe('');
    expect(textOf(el)).toContain('events.form.publishAgain');
  });

  it('says so when it could not be cancelled', async () => {
    const { el, fixture, api, notify } = await render({ id: '7', dialogs: mockDialogs(true) });
    const down = new Error('down');
    api.update.mockRejectedValueOnce(down);
    clickButton(el, 'events.form.cancelEvent');
    await settle(fixture);
    expect(notify.error).toHaveBeenCalledWith(down);
    expect(textOf(el)).toContain('events.form.cancelEvent');
  });

  it.each([
    ['draft', 'events.form.deleteDraftHelp'],
    ['published', 'events.form.deleteHelp'],
  ] as const)('asks before deleting a %s event with what it means', async (state, message) => {
    const dialogs = mockDialogs(false);
    const { el, fixture } = await render({ id: '7', dialogs, event: schoolEvent({ state }) });
    clickButton(el, 'common.delete');
    await settle(fixture);
    expect(dialogs.mock.open.mock.calls[0][1]).toMatchObject({ message });
  });

  it('keeps a cancelled event cancelled when saved', async () => {
    const { el, fixture, api } = await render({
      id: '7',
      event: schoolEvent({ state: 'cancelled' }),
    });
    clickButton(el, 'common.save');
    await settle(fixture);
    expect(api.update.mock.calls[0][1]).not.toHaveProperty('state');
  });

  it('sends only what was changed, so what someone else saved meanwhile stays', async () => {
    const { el, fixture, api } = await render({ id: '7' });
    fill(el, '#ev-name', 'Winter social');
    clickButton(el, 'common.save');
    await settle(fixture);
    expect(api.update).toHaveBeenCalledWith(7, { name: 'Winter social', notify: false });
  });

  it('needs the room of an event held at the school', async () => {
    const { el, fixture, api } = await render({
      id: '7',
      event: schoolEvent({ room: null, venue: 'Teatro' }),
    });
    clickButton(el, 'events.form.place.room');
    fixture.detectChanges();
    clickButton(el, 'common.save');
    await settle(fixture);
    expect(api.update).not.toHaveBeenCalled();
    expect(textOf(el)).toContain('validation.required');
    // Back outside, there is no room to choose.
    clickButton(el, 'events.form.place.outside');
    fixture.detectChanges();
    clickButton(el, 'common.save');
    await settle(fixture);
    expect(api.update).toHaveBeenCalledTimes(1);
  });

  it('places the event outside the school', async () => {
    const { el, fixture, api } = await render({ id: '7' });
    clickButton(el, 'events.form.place.outside');
    fixture.detectChanges();
    fill(el, '#ev-venue', 'Teatro');
    clickButton(el, 'common.save');
    await settle(fixture);
    expect(api.update).toHaveBeenCalledWith(
      7,
      expect.objectContaining({ room_id: null, venue: 'Teatro' }),
    );
  });

  it('adds a date a week after the last, takes one away, and repeats', async () => {
    const { el, fixture } = await render({
      id: '7',
      dialogs: formDialogs({
        every: 'week',
        from: '2026-12-25',
        until: '2027-01-08',
        starts_at: '20:00',
        ends_at: '22:30',
      }),
    });
    clickButton(el, 'events.form.addDate');
    fixture.detectChanges();
    expect(el.querySelector<HTMLInputElement>('#ed-day-1')!.value).toBe('2026-12-25');
    expect(el.querySelector<HTMLInputElement>('#ed-from-1')!.value).toBe('20:00');
    clickButton(el, 'events.form.repeat');
    await settle(fixture);
    expect(el.querySelectorAll('[data-testid="event-date"]')).toHaveLength(4);
    el.querySelectorAll<HTMLButtonElement>('[aria-label="events.form.removeDate"]')[0].click();
    fixture.detectChanges();
    expect(el.querySelectorAll('[data-testid="event-date"]')).toHaveLength(3);
  });

  it('says when the event has all the days of a repeat', async () => {
    const { el, fixture, notify } = await render({
      id: '7',
      dialogs: formDialogs({ every: 'week', from: '2026-12-18', until: '2026-12-24' }),
    });
    clickButton(el, 'events.form.repeat');
    await settle(fixture);
    expect(notify.failed).toHaveBeenCalledWith('events.repeat.none');
    expect(el.querySelectorAll('[data-testid="event-date"]')).toHaveLength(1);
  });

  it('starts the first date today, and repeats nothing when closed', async () => {
    const { el, fixture } = await render({ dialogs: formDialogs(undefined) });
    clickButton(el, 'events.form.repeat');
    await settle(fixture);
    expect(el.querySelectorAll('[data-testid="event-date"]')).toHaveLength(0);
    clickButton(el, 'events.form.addDate');
    fixture.detectChanges();
    expect(el.querySelector<HTMLInputElement>('#ed-day-0')!.value).toBe('2026-12-14');
  });

  it('warns about classes in the room after a short pause', async () => {
    const { fixture, el, api } = await render({ id: '7' });
    api.conflicts.mockResolvedValue({
      data: [{ date: '2026-12-18', kind: 'class', name: 'Lindy 1' }],
    });
    await new Promise((r) => setTimeout(r, 550));
    await settle(fixture);
    expect(api.conflicts).toHaveBeenCalledWith(
      1,
      [{ starts_on: '2026-12-18', ends_on: null, starts_at: '20:00', ends_at: '22:30' }],
      7,
    );
    expect(el.querySelector('[data-testid="date-warning"]')).not.toBeNull();
  });

  it('sends a new poster', async () => {
    const { fixture, api } = await render({ id: '7' });
    const page = fixture.componentInstance as unknown as { setPoster(p: string | null): void };
    page.setPoster('data:image/webp;x');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('aside img').getAttribute('src')).toBe(
      'data:image/webp;x',
    );
    clickButton(fixture.nativeElement, 'common.save');
    await settle(fixture);
    expect(api.update.mock.calls[0][1].poster).toBe('data:image/webp;x');
  });

  it('takes the saved poster away', async () => {
    const { fixture, api } = await render({ id: '7', event: schoolEvent({ poster_url: 'api/p' }) });
    (fixture.componentInstance as unknown as { setPoster(p: null): void }).setPoster(null);
    clickButton(fixture.nativeElement, 'common.save');
    await settle(fixture);
    expect(api.update.mock.calls[0][1].poster).toBeNull();
  });

  it('keeps no poster when one never was', async () => {
    const { fixture, api } = await render({ id: '7' });
    (fixture.componentInstance as unknown as { setPoster(p: null): void }).setPoster(null);
    clickButton(fixture.nativeElement, 'common.save');
    await settle(fixture);
    expect('poster' in api.update.mock.calls[0][1]).toBe(false);
  });

  it('duplicates the event and opens the copy', async () => {
    const { el, fixture, api, notify, navigate } = await render({ id: '7' });
    clickButton(el, 'events.form.duplicate');
    fixture.detectChanges();
    clickButton(el, 'events.form.duplicate');
    await settle(fixture);
    expect(api.duplicate).toHaveBeenCalledExactlyOnceWith(7);
    expect(notify.success).toHaveBeenCalledWith('events.form.duplicated');
    expect(navigate).toHaveBeenCalledWith(['/manager/events', 12]);

    const name = () => el.querySelector<HTMLInputElement>('#ev-name')!.value;
    const open = async (id: string, event: SchoolEvent) => {
      api.one.mockResolvedValueOnce({ data: event });
      fixture.componentRef.setInput('id', id);
      await settle(fixture);
    };
    await open('12', schoolEvent({ id: 12, name: 'Copy' }));
    expect(name()).toBe('Copy');
    // Back, in the browser: the first event again, and saving changes that one.
    await open('7', schoolEvent({ id: 7 }));
    expect(name()).toBe('Friday social');
    clickButton(el, 'common.save');
    await settle(fixture);
    expect(api.update).toHaveBeenLastCalledWith(7, expect.anything());
  });

  it('reports a failed copy', async () => {
    const { el, fixture, api, notify } = await render({ id: '7' });
    api.duplicate.mockRejectedValue(new Error('x'));
    clickButton(el, 'events.form.duplicate');
    await settle(fixture);
    expect(notify.error).toHaveBeenCalled();
  });

  it('deletes the event once the manager is sure', async () => {
    const { el, fixture, api, navigateByUrl } = await render({
      id: '7',
      dialogs: mockDialogs(false, true),
    });
    clickButton(el, 'common.delete');
    await settle(fixture);
    expect(api.remove).not.toHaveBeenCalled();
    const { promise, resolve } = later<never>();
    api.remove.mockReturnValueOnce(promise);
    const button = clickButton(el, 'common.delete') as HTMLButtonElement;
    await settle(fixture);
    // Nothing else can be pressed while it goes.
    expect(button.disabled).toBe(true);
    resolve(UNUSED);
    await settle(fixture);
    expect(api.remove).toHaveBeenCalledExactlyOnceWith(7);
    expect(navigateByUrl).toHaveBeenCalledWith('/manager/events');
  });

  it('reports a failed delete', async () => {
    const { el, fixture, api, notify } = await render({ id: '7', dialogs: mockDialogs(true) });
    api.remove.mockRejectedValue(new Error('x'));
    clickButton(el, 'common.delete');
    await settle(fixture);
    expect(notify.error).toHaveBeenCalled();
  });

  it('shows no form when the event could not be loaded, and tries again', async () => {
    const { el, fixture } = await render({
      id: '7',
      rooms: vi.fn().mockRejectedValueOnce(new Error('x')).mockResolvedValue([room()]),
    });
    expect(textOf(el)).toContain('common.loadFailed');
    expect(el.querySelector('form')).toBeNull();
    clickButton(el, 'common.tryAgain');
    await settle(fixture);
    expect(el.querySelector<HTMLInputElement>('#ev-name')!.value).toBe('Friday social');
  });

  it('says that a deleted event is no longer here', async () => {
    const { el } = await render({ id: '7', one: vi.fn().mockRejectedValue(notFoundError) });
    expect(textOf(el)).toContain('common.notFound');
    expect(textOf(el)).not.toContain('common.tryAgain');
  });

  it('shows dates on the preview', async () => {
    const { el } = await render({
      id: '7',
      event: schoolEvent({ dates: [eventDate(), eventDate({ id: 2, starts_on: '2027-01-15' })] }),
    });
    expect(textOf(el.querySelector('aside')!)).toContain('events.moreDates');
  });

  it('saves a draft with Enter, and never publishes it', async () => {
    const { el, fixture, api } = await render();
    document.body.append(el);
    fill(el, '#ev-name', 'Balboa workshop');
    // Enter in a field presses the form's first submit button.
    const first = el.querySelector<HTMLButtonElement>('form button[type=submit]')!;
    expect(textOf(first)).toContain('events.form.saveDraft');
    clickButton(el, 'events.form.publish');
    await settle(fixture);
    expect(api.create).toHaveBeenCalledWith(expect.objectContaining({ state: 'published' }));
    el.remove();
  });

  it('says only what clashes with the dates as they are now', async () => {
    const { fixture, el, api } = await render({ id: '7' });
    const { promise, resolve } = later();
    api.conflicts.mockReturnValueOnce(promise);
    await new Promise((r) => setTimeout(r, 550));
    expect(api.conflicts).toHaveBeenCalledTimes(1);
    fill(el, '#ed-day-0', '2026-12-19');
    await settle(fixture);
    // The answer about the 18th comes once the 19th is typed.
    resolve({ data: [{ date: '2026-12-19', kind: 'class', name: 'Lindy 1' }] } as never);
    await settle(fixture);
    expect(el.querySelector('[data-testid="date-warning"]')).toBeNull();
  });

  it('refuses an end hours before the start', async () => {
    const { el, fixture, api } = await render({
      id: '7',
      event: schoolEvent({ dates: [eventDate({ starts_at: '20:00', ends_at: '18:00' })] }),
    });
    clickButton(el, 'common.save');
    await settle(fixture);
    expect(api.update).not.toHaveBeenCalled();
    expect(textOf(el)).toContain('validation.endsThatNight');
  });

  it('asks before dates or a poster are lost, not once saved', async () => {
    const dialogs = mockDialogs(false, false, false);
    const { el, fixture, api } = await render({ id: '7', dialogs });
    const unsaved = TestBed.inject(UnsavedService);
    expect(await unsaved.mayLeave()).toBe(true);
    clickButton(el, 'events.form.addDate');
    await settle(fixture);
    expect(await unsaved.mayLeave()).toBe(false);
    clickButton(el, 'events.form.duplicate');
    await settle(fixture);
    expect(api.duplicate).not.toHaveBeenCalled();
    clickButton(el, 'common.save');
    await settle(fixture);
    expect(await unsaved.mayLeave()).toBe(true);
    fixture.componentInstance['setPoster']('data:image/png;base64,AA');
    await settle(fixture);
    expect(await unsaved.mayLeave()).toBe(false);
  });

  it('goes to the saved event, or away from a deleted one, without asking about its poster', async () => {
    const dialogs = mockDialogs();
    const { el, fixture, navigate, navigateByUrl } = await render({ dialogs });
    const unsaved = TestBed.inject(UnsavedService);
    const left: boolean[] = [];
    // As the router does, which asks at once.
    const leave = async () => {
      left.push(await unsaved.mayLeave());
      return true;
    };
    navigate.mockImplementation(leave);
    navigateByUrl.mockImplementation(leave);
    fill(el, '#ev-name', 'Balboa workshop');
    fixture.componentInstance['setPoster']('data:image/png;base64,AA');
    await settle(fixture);
    clickButton(el, 'events.form.saveDraft');
    await settle(fixture);
    expect(left).toEqual([true]);
    fixture.componentInstance['setPoster']('data:image/png;base64,BB');
    await settle(fixture);
    dialogs.mock.open.mockResolvedValue(true);
    await fixture.componentInstance['remove']();
    expect(left).toEqual([true, true]);
  });

  it('asks before the kind of place chosen is lost', async () => {
    const { fixture } = await render({ id: '7' });
    fixture.componentInstance['setPlace']('outside');
    await settle(fixture);
    expect(await TestBed.inject(UnsavedService).mayLeave()).toBe(false);
  });
});
