import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { EngagementApiService } from '../../../../core/engagement-api.service';
import { DriftingList, DriftingStudent } from '../../../../core/models/engagement.model';
import {
  clickButton,
  mockNotify,
  mockService,
  provideTestApp,
  settle,
  textOf,
  StandIns,
} from '../../../../../testing/providers';
import { DriftingCardComponent } from './drifting-card.component';

describe('DriftingCardComponent', () => {
  const drifter = (id: number, over: Partial<DriftingStudent> = {}): DriftingStudent => ({
    id,
    name: `Student ${id}`,
    email: `s${id}@example.com`,
    phone: null,
    reasons: [{ kind: 'not_renewed', term: 'February' }],
    last_danced: '2027-01-19',
    ...over,
  });
  const LIST: DriftingList = {
    data: [
      drifter(1, {
        name: 'Ana',
        phone: '600',
        reasons: [
          { kind: 'missed_row', count: 3 },
          { kind: 'not_renewed', term: 'February' },
        ],
        last_danced: null,
      }),
      drifter(2, { name: 'Bea', reasons: [{ kind: 'falling', before: 1, now: 0.5 }] }),
      drifter(3, { reasons: [{ kind: 'not_back', term: 'December' }] }),
      ...[4, 5, 6].map((id) => drifter(id)),
    ],
    reached_out: 1,
  };

  async function render(list: StandIns<EngagementApiService>['drifting'] = LIST) {
    const api = mockService(EngagementApiService, {
      drifting: list,
      reachedOut: { reached_out_at: '2027-01-25T10:00:00Z' },
    });
    const notify = mockNotify();
    TestBed.configureTestingModule({
      imports: [DriftingCardComponent],
      providers: [provideTestApp(), provideRouter([]), api.provider, notify.provider],
    });
    const fixture = TestBed.createComponent(DriftingCardComponent);
    fixture.detectChanges();
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const rows = () => [...el.querySelectorAll<HTMLElement>('[data-testid=drifter]')];
    return { fixture, el, rows, api: api.mock, notify: notify.mock };
  }

  it('lists the students with why, the first five then all', async () => {
    const { fixture, el, rows } = await render();
    expect(rows().length).toBe(5);
    expect(textOf(rows()[0])).toContain('Ana');
    expect(textOf(rows()[0])).toContain(
      'drifting.reasons.missed_row · drifting.reasons.not_renewed',
    );
    expect(textOf(rows()[0])).toContain('drifting.noClassLately');
    expect(rows()[0].querySelector('a[href="tel:600"]')).not.toBeNull();
    expect(textOf(rows()[1])).toContain('drifting.reasons.falling');
    expect(textOf(rows()[1])).toContain('drifting.lastDanced');
    expect(rows()[1].querySelector('a[href="mailto:s2@example.com"]')).not.toBeNull();
    expect(rows()[1].querySelector('a[href^="tel:"]')).toBeNull();
    expect(textOf(rows()[2])).toContain('drifting.reasons.not_back');
    expect(textOf(el)).toContain('drifting.hidden.one');

    clickButton(el, 'common.showAll');
    fixture.detectChanges();
    expect(rows().length).toBe(6);
    clickButton(el, 'common.showFewer');
    fixture.detectChanges();
    expect(rows().length).toBe(5);
  });

  it('takes a student off the list once a manager got in touch', async () => {
    const { fixture, el, rows, api, notify } = await render();
    clickButton(rows()[0], 'drifting.reachedOut');
    await settle(fixture);
    expect(api.reachedOut).toHaveBeenCalledWith(1, true);
    expect(notify.undoable).toHaveBeenCalledWith(
      'drifting.done',
      { name: 'Ana' },
      expect.any(Function),
    );
    expect(textOf(rows()[0])).not.toContain('Ana');
    expect(textOf(el)).toContain('drifting.hidden.other');

    api.reachedOut.mockRejectedValueOnce(new Error('x'));
    clickButton(rows()[0], 'drifting.reachedOut');
    await settle(fixture);
    expect(notify.error).toHaveBeenCalled();
  });

  it('puts a student back on the list with Undo', async () => {
    const { fixture, rows, api, notify } = await render();
    clickButton(rows()[0], 'drifting.reachedOut');
    await settle(fixture);
    const undo = notify.undoable.mock.lastCall![2];
    undo();
    await settle(fixture);
    expect(api.reachedOut).toHaveBeenLastCalledWith(1, false);
    expect(textOf(rows()[0])).toContain('Ana');

    api.reachedOut.mockRejectedValueOnce(new Error('x'));
    undo();
    await settle(fixture);
    expect(notify.error).toHaveBeenCalledOnce();
  });

  it('draws nothing when nobody is drifting, and reports a failed load', async () => {
    const empty = await render({ data: [], reached_out: 0 });
    expect(empty.el.querySelector('[data-testid=drifting]')).toBeNull();
    TestBed.resetTestingModule();
    const failed = await render(vi.fn().mockRejectedValue(new Error('down')));
    expect(textOf(failed.el)).toContain('common.loadFailed');
  });
});
