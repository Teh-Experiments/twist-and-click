import { TestBed } from '@angular/core/testing';
import { RenewalPreview } from '../../../../core/school.model';
import { TermChangeApiService } from '../../../../core/term-change-api.service';
import { classSummary, term } from '../../../../../testing/fixtures';
import {
  choose,
  clickButton,
  mockService,
  provideDialog,
  provideTestApp,
  settle,
  textOf,
  later,
} from '../../../../../testing/providers';
import { UnsavedService } from '../../../../shared/unsaved/unsaved.service';
import { RenewDialogComponent } from './renew-dialog.component';

describe('RenewDialogComponent', () => {
  const classes = [
    { class: classSummary(), role: 'leader' as const },
    { class: classSummary({ id: 11 }), role: null },
  ];
  const preview = (over: Partial<RenewalPreview> = {}): RenewalPreview => ({
    term_empty: false,
    students: [
      { id: 1, name: 'Ana', renewed: false, classes },
      { id: 2, name: 'Ben', renewed: true, classes: [classes[0]] },
    ],
    ...over,
  });

  async function render(first: unknown = preview()) {
    const api = mockService(TermChangeApiService, {
      renewable:
        first instanceof Error
          ? vi.fn().mockRejectedValue(first)
          : vi.fn().mockResolvedValue(first),
      renew: { created: 3, skipped: [] },
    });
    const dialog = provideDialog({
      target: term({ id: 7, name: 'Spring', starts_on: '2027-03-01' }),
      others: [
        term({ id: 6, name: 'Winter', starts_on: '2027-01-01' }),
        term({ id: 5, name: 'Autumn', starts_on: '2026-09-01' }),
      ],
    });
    TestBed.configureTestingModule({
      imports: [RenewDialogComponent],
      providers: [provideTestApp(), api.provider, dialog.providers],
    });
    const fixture = TestBed.createComponent(RenewDialogComponent);
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const box = (id: string) => el.querySelector<HTMLButtonElement>(`#rn-${id}`)!;
    const ticked = () =>
      ['student-1', 'student-2'].filter((id) => box(id).getAttribute('aria-checked') === 'true');
    return { fixture, el, box, ticked, api: api.mock, ref: dialog.ref };
  }

  it('lists the students with their classes, those not in the new term unticked', async () => {
    const { el, ticked, api } = await render();
    expect(api.renewable).toHaveBeenCalledWith(7, 6);
    const missing = textOf(el.querySelector('[data-testid="renew-missing"]')!);
    expect(missing).toContain('Ana');
    expect(missing).toContain('Lindy Hop Beginners, Martes 19:00–20:00 (roles.leader)');
    expect(el.querySelector('[data-testid="renew-warning"]')).not.toBeNull();
    expect(ticked()).toEqual(['student-2']);
    expect(textOf(el)).toContain('enrolments.renewDo.one');
  });

  it('ticks a group or one student, and copies those ticked', async () => {
    const { fixture, el, box, ticked, api, ref } = await render();
    box('missing').click();
    await settle(fixture);
    expect(ticked()).toEqual(['student-1', 'student-2']);
    box('student-2').click();
    await settle(fixture);
    expect(ticked()).toEqual(['student-1']);
    clickButton(el, 'enrolments.renewDo.other');
    await settle(fixture);
    expect(api.renew).toHaveBeenCalledWith(7, { from_term_id: 6, student_ids: [1] });
    expect(ref.close).toHaveBeenCalledWith({ created: 3, skipped: [] });
  });

  it('starts with everyone when the new term is empty', async () => {
    const students = preview().students.map((s) => ({ ...s, renewed: false }));
    const { fixture, el, box, ticked } = await render(preview({ term_empty: true, students }));
    expect(ticked()).toEqual(['student-1', 'student-2']);
    expect(el.querySelector('[data-testid="renew-warning"]')).toBeNull();
    box('missing').click();
    await settle(fixture);
    expect(ticked()).toEqual([]);
    expect(textOf(el)).toContain('enrolments.renewDo.zero');
  });

  it('copies from another term, and says when nothing is left', async () => {
    const { fixture, el, api } = await render();
    api.renewable.mockResolvedValue(preview({ students: [] }));
    choose(el, '#rn-from', 'Autumn');
    await settle(fixture);
    expect(api.renewable).toHaveBeenLastCalledWith(7, 5);
    expect(textOf(el)).toContain('enrolments.renewNone');
  });

  it('shows why loading or copying failed', async () => {
    const { fixture, el, api, ref } = await render(new Error('x'));
    expect(el.querySelector('[role="alert"]')).not.toBeNull();
    api.renewable.mockResolvedValue(preview());
    choose(el, '#rn-from', 'Autumn');
    await settle(fixture);
    expect(el.querySelector('[role="alert"]')).toBeNull();
    api.renew.mockRejectedValue(new Error('x'));
    clickButton(el, 'enrolments.renewDo.one');
    await settle(fixture);
    expect(el.querySelector('[role="alert"]')).not.toBeNull();
    expect(ref.close).not.toHaveBeenCalled();
    clickButton(el, 'common.cancel');
    expect(ref.close).toHaveBeenCalled();
  });

  it('drops a failure of the term chosen before', async () => {
    const { fixture, el, api } = await render();
    const { promise, reject } = later();
    api.renewable.mockReturnValueOnce(promise);
    choose(el, '#rn-from', 'Autumn');
    choose(el, '#rn-from', 'Winter');
    await settle(fixture);
    reject(new Error('down'));
    await settle(fixture);
    expect(textOf(el)).toContain('Ana');
    expect(textOf(el)).not.toContain('errors.unknown');
  });

  it('asks before ticks are lost, not when they are as they were', async () => {
    const { fixture, box } = await render();
    const loses = () => TestBed.inject(UnsavedService)['loses']();
    expect(loses()).toBe(false);
    box('student-1').click();
    await settle(fixture);
    expect(loses()).toBe(true);
    box('student-1').click();
    await settle(fixture);
    expect(loses()).toBe(false);
  });
});
