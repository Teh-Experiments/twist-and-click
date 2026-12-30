import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { ClassWithCounts } from '../../../../core/school.model';
import { WaitlistApiService } from '../../../../core/waitlist-api.service';
import { classSummary, classWithCounts, student } from '../../../../../testing/fixtures';
import {
  StandIns,
  UNUSED,
  choose,
  clickButton,
  findButton,
  mockDialogs,
  mockNotify,
  mockService,
  provideTestApp,
  settle,
  textOf,
} from '../../../../../testing/providers';
import { classWaitlist, termPlaces, waitlistEntry } from '../../../../../testing/waitlist.fixtures';
import { ClassWaitlistComponent } from './class-waitlist.component';
import { PlaceDialogComponent } from './place-dialog/place-dialog.component';

describe('ClassWaitlistComponent', () => {
  const eva = student({ id: 20, name: 'Eva Ruiz', roles: [{ discipline_id: 1, role: 'leader' }] });
  const ana = student({ id: 30, name: 'Ana Gil', email: 'ana@example.com' });
  const gone = student({ id: 31, name: 'Eva Gone', email: 'gone@example.com', active: false });

  async function render(
    over: StandIns<WaitlistApiService> = {},
    answers: unknown[] = [],
    danceClass: ClassWithCounts = classWithCounts({ waiting: 1 }),
  ) {
    const api = mockService(WaitlistApiService, {
      list: classWaitlist(),
      add: UNUSED,
      remove: UNUSED,
      ...over,
    });
    const notify = mockNotify();
    const dialogs = mockDialogs(...answers);
    TestBed.configureTestingModule({
      imports: [ClassWaitlistComponent],
      providers: [provideTestApp(), api.provider, notify.provider, dialogs.provider],
    });
    const fixture = TestBed.createComponent(ClassWaitlistComponent);
    fixture.componentRef.setInput('danceClass', danceClass);
    fixture.componentRef.setInput('students', [eva, ana, gone]);
    const changed = vi.fn();
    fixture.componentInstance.changed.subscribe(changed);
    fixture.detectChanges();
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    return { fixture, el, api: api.mock, notify: notify.mock, dialogs: dialogs.mock, changed };
  }

  /** Types in the box of who to add. */
  async function search(ctx: Awaited<ReturnType<typeof render>>, text: string) {
    const box = ctx.el.querySelector<HTMLInputElement>('app-student-search input')!;
    box.value = text;
    box.dispatchEvent(new Event('input'));
    await settle(ctx.fixture);
  }

  it('lists who waits, since when, and where there are places', async () => {
    const { el, api } = await render({
      list: classWaitlist({
        data: [
          waitlistEntry(),
          waitlistEntry({ id: 4, student: eva, role: null, by_school: true }),
        ],
        terms: [termPlaces(), termPlaces({ id: 8, name: 'Winter', free: 1 })],
      }),
    });
    expect(api.list).toHaveBeenCalledWith(classSummary().id);
    const rows = [...el.querySelectorAll<HTMLElement>('ol > li')].map(textOf);
    expect(rows[0]).toContain('Ana Gil');
    expect(rows[0]).toContain('roles.follower');
    expect(rows[0]).toContain('waitlist.since');
    expect(rows[1]).toContain('waitlist.sinceSchool');
    expect(rows[1]).not.toContain('roles.');
    expect(textOf(el.querySelector('[data-testid=places]')!)).toContain(
      'Autumn: waitlist.full · Winter: waitlist.free.one',
    );
  });

  it('says when nobody waits, and lets the manager try again when it fails', async () => {
    const list = vi
      .fn()
      .mockRejectedValueOnce(new Error('x'))
      .mockResolvedValue(classWaitlist({ data: [] }));
    const { fixture, el } = await render({ list });
    expect(textOf(el)).not.toContain('waitlist.empty');
    el.querySelector<HTMLElement>('app-load-failed button')!.click();
    await settle(fixture);
    expect(textOf(el)).toContain('waitlist.empty');
  });

  it('loads again when someone joins or leaves the class', async () => {
    const { fixture, api } = await render();
    expect(api.list).toHaveBeenCalledTimes(1);
    fixture.componentRef.setInput('danceClass', classWithCounts({ waiting: 0 }));
    await settle(fixture);
    fixture.componentRef.setInput('version', 1);
    await settle(fixture);
    expect(api.list).toHaveBeenCalledTimes(3);
    // As many as before, and another role has places.
    const counts = { ...classWithCounts().counts };
    [counts.leader, counts.follower] = [counts.leader + 1, counts.follower - 1];
    fixture.componentRef.setInput('danceClass', classWithCounts({ waiting: 0, counts }));
    await settle(fixture);
    expect(api.list).toHaveBeenCalledTimes(4);
    fixture.componentRef.setInput(
      'danceClass',
      classWithCounts({ waiting: 0, counts, expected: 2 }),
    );
    await settle(fixture);
    expect(api.list).toHaveBeenCalledTimes(5);
  });

  it('gives a place only in the terms where they are not in the class yet', async () => {
    const list = classWaitlist({
      data: [waitlistEntry({ in_terms: [7] }), waitlistEntry({ id: 4, in_terms: [7, 8] })],
      terms: [termPlaces(), termPlaces({ id: 8 })],
    });
    const { fixture, el, dialogs } = await render({ list });
    const [one, none] = el.querySelectorAll<HTMLElement>('ol > li');
    expect(textOf(one)).not.toContain('waitlist.noTerm');
    expect(textOf(none)).toContain('waitlist.noTerm');
    expect(textOf(none)).not.toContain('waitlist.give');
    clickButton(one, 'waitlist.give');
    await settle(fixture);
    expect(dialogs.open.mock.calls[0][1]).toMatchObject({ terms: [termPlaces({ id: 8 })] });
  });

  it('gives a place, and says whether the student hears of it', async () => {
    const told = { emails: { sent: 1, mail_configured: true } };
    const mailOff = { emails: { sent: 0, mail_configured: false } };
    const { fixture, el, dialogs, notify, changed, api } = await render({}, [
      told,
      mailOff,
      { emails: null },
    ]);
    const give = async () => {
      clickButton(el, 'waitlist.give');
      await settle(fixture);
    };
    await give();
    expect(dialogs.open).toHaveBeenCalledWith(PlaceDialogComponent, {
      entry: waitlistEntry(),
      danceClass: classWithCounts({ waiting: 1 }),
      terms: [termPlaces()],
    });
    expect(notify.success).toHaveBeenLastCalledWith('waitlist.givenTold');
    await give();
    expect(notify.failed).toHaveBeenCalledWith('waitlist.givenMailOff');
    await give();
    expect(notify.success).toHaveBeenLastCalledWith('waitlist.given');
    expect(changed).toHaveBeenCalledTimes(3);
    // Closed without giving it: the list may have changed.
    await give();
    expect(changed).toHaveBeenCalledTimes(3);
    expect(api.list).toHaveBeenCalledTimes(2);
  });

  it('takes someone off the list after asking', async () => {
    const { fixture, el, api, changed } = await render({}, [false, true]);
    const remove = el.querySelector<HTMLElement>('button[aria-label="waitlist.remove"]')!;
    remove.click();
    await settle(fixture);
    expect(api.remove).not.toHaveBeenCalled();
    remove.click();
    await settle(fixture);
    expect(api.remove).toHaveBeenCalledWith(3);
    expect(changed).toHaveBeenCalledTimes(1);
  });

  it('puts an active student who is not on it yet on the list, in their usual role', async () => {
    const ctx = await render();
    const { fixture, el, api, changed } = ctx;
    clickButton(el, 'waitlist.add');
    await settle(fixture);
    await search(ctx, 'ana');
    expect(textOf(el)).toContain('waitlist.noMatch');
    await search(ctx, 'eva');
    expect(textOf(el.querySelector('app-select')!)).toContain('roles.leader');
    choose(el, 'app-select', 'roles.both');
    await settle(fixture);
    clickButton(el, 'waitlist.addDo');
    await settle(fixture);
    expect(api.add).toHaveBeenCalledWith(classSummary().id, { user_id: 20, role: 'both' });
    expect(changed).toHaveBeenCalledTimes(1);
    expect(el.querySelector('form')).toBeNull();
  });

  it('asks for no role in a class without them, and stays open when refused', async () => {
    const solo = classWithCounts({
      discipline: { id: 2, name: 'Solo', partnered: false, colour: null },
    });
    const add = vi.fn().mockRejectedValue(new HttpErrorResponse({ status: 422 }));
    const ctx = await render({ add }, [], solo);
    clickButton(ctx.el, 'waitlist.add');
    await settle(ctx.fixture);
    expect(ctx.el.querySelector('app-select')).toBeNull();
    await search(ctx, 'eva');
    clickButton(ctx.el, 'waitlist.addDo');
    await settle(ctx.fixture);
    expect(add).toHaveBeenCalledWith(solo.id, { user_id: 20, role: null });
    expect(ctx.notify.error).toHaveBeenCalled();
    expect(ctx.changed).not.toHaveBeenCalled();
    expect(findButton(ctx.el, 'waitlist.addDo')).toBeTruthy();
  });
});
