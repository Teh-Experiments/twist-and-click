import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { classSummary } from '../../../../testing/fixtures';
import {
  choose,
  clickButton,
  mockNotify,
  mockService,
  optionsOf,
  provideTestApp,
  settle,
  textOf,
} from '../../../../testing/providers';
import { recap, recapsList } from '../../../../testing/recaps.fixtures';
import { RecapsApiService } from '../../../core/recaps-api.service';
import { StudentRecapsComponent } from './student-recaps.component';

describe('StudentRecapsComponent', () => {
  const balboa = classSummary({
    id: 11,
    discipline: { id: 2, name: 'Balboa', partnered: true, colour: null },
  });
  const list = recapsList({
    data: [
      recap({ id: 1, missed: true, published_at: '2026-12-20T10:00:00Z' }),
      recap({ id: 2, class: balboa }),
      recap({ id: 3 }),
    ],
    seen_at: '2026-12-18T10:00:00+00:00',
  });

  async function render(methods: Record<string, unknown> = {}) {
    const api = mockService(RecapsApiService, {
      list,
      seen: { seen_at: '2026-12-22T10:00:00+00:00' },
      ...methods,
    });
    const notify = mockNotify();
    TestBed.configureTestingModule({
      imports: [StudentRecapsComponent],
      providers: [provideTestApp(), api.provider, notify.provider],
    });
    const fixture = TestBed.createComponent(StudentRecapsComponent);
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    document.body.append(el);
    const ids = () =>
      [...el.querySelectorAll('[data-testid="recap-card"]')].map((a) =>
        Number(a.getAttribute('href')!.split('/').pop()),
      );
    return { fixture, el, ids, api: api.mock, notify: notify.mock };
  }

  it('lists the recaps, keeps the new mark while open and tells the server', async () => {
    const { el, ids, api } = await render();
    expect(ids()).toEqual([1, 2, 3]);
    expect(textOf(el).split('recaps.new').length - 1).toBe(1);
    expect(textOf(el)).toContain('recaps.keptFor');
    expect(api.seen).toHaveBeenCalled();
  });

  it('says nothing about days when the school keeps the videos', async () => {
    const { el } = await render({ list: { ...list, days: null } });
    expect(textOf(el)).not.toContain('recaps.keptFor');
  });

  it('filters by class and by those missed', async () => {
    const { fixture, el, ids } = await render();
    expect(optionsOf(el, '#recap-class')).toEqual([
      'recaps.allClasses',
      'Lindy Hop · Beginners',
      'Balboa · Beginners',
    ]);
    choose(el, '#recap-class', 'Balboa');
    await settle(fixture);
    expect(ids()).toEqual([2]);
    clickButton(el, 'recaps.onlyMissed');
    await settle(fixture);
    expect(textOf(el)).toContain('recaps.noneShown');
    choose(el, '#recap-class', 'recaps.allClasses');
    await settle(fixture);
    expect(ids()).toEqual([1]);
  });

  it('keeps the filters in the address', async () => {
    const { fixture, el, ids } = await render();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    fixture.componentRef.setInput('of', '11');
    await settle(fixture);
    expect(ids()).toEqual([2]);
    clickButton(el, 'recaps.onlyMissed');
    expect(navigate).toHaveBeenLastCalledWith([], {
      queryParams: { of: 11, missed: 1 },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
    choose(el, '#recap-class', 'recaps.allClasses');
    expect(navigate).toHaveBeenLastCalledWith([], {
      queryParams: { of: null, missed: 1 },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  });

  it('needs no filters for one class without absences', async () => {
    const { el, api } = await render({ list: recapsList({ seen_at: '2026-12-30T10:00:00Z' }) });
    expect(el.querySelector('#recap-class')).toBeNull();
    expect(textOf(el)).not.toContain('recaps.onlyMissed');
    expect(api.seen).not.toHaveBeenCalled();
  });

  it('says when there are none, and when loading fails', async () => {
    const { el } = await render({ list: recapsList({ data: [] }) });
    expect(textOf(el)).toContain('recaps.none');
    TestBed.resetTestingModule();
    const failed = await render({ list: vi.fn().mockRejectedValue(new Error('x')) });
    expect(textOf(failed.el)).toContain('common.loadFailed');
  });
});
