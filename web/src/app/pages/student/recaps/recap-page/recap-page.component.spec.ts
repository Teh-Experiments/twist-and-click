import { TestBed } from '@angular/core/testing';
import {
  clickButton,
  mockService,
  provideTestApp,
  settle,
  textOf,
  StandIns,
} from '../../../../../testing/providers';
import { notes, recap, recapsList } from '../../../../../testing/recaps.fixtures';
import { RecapsApiService } from '../../../../core/recaps-api.service';
import { RecapPageComponent } from './recap-page.component';

describe('RecapPageComponent', () => {
  async function render(id: string, list: StandIns<RecapsApiService>['list']) {
    const api = mockService(RecapsApiService, { list });
    TestBed.configureTestingModule({
      imports: [RecapPageComponent],
      providers: [provideTestApp(), api.provider],
    });
    const fixture = TestBed.createComponent(RecapPageComponent);
    fixture.componentRef.setInput('id', id);
    fixture.detectChanges();
    const waiting = !!fixture.nativeElement.querySelector('app-list-skeleton');
    await settle(fixture);
    return { fixture, el: fixture.nativeElement as HTMLElement, waiting };
  }

  it('plays the recap with its class, date, note and last day', async () => {
    const { el, waiting } = await render('5', recapsList({ data: [recap({ missed: true })] }));
    expect(waiting).toBe(true);
    const text = textOf(el);
    expect(el.querySelector('video')).not.toBeNull();
    expect(text).toContain('Lindy Hop · Beginners');
    expect(text).toContain('19:00');
    expect(text).toContain('Swingout from closed');
    expect(text).toContain('recaps.missed');
    expect(text).toContain('recaps.addedBy');
    expect(text).toContain('recaps.until');
  });

  it('gives no last day when the school keeps the videos', async () => {
    const { el } = await render('5', recapsList({ data: [recap({ last_day: null })], days: null }));
    expect(el.querySelector('video')).not.toBeNull();
    expect(textOf(el)).not.toContain('recaps.until');
  });

  it('shows notes on their own, without a player or a last day', async () => {
    const { el } = await render('5', recapsList({ data: [notes({ note: 'One\nTwo' })] }));
    expect(el.querySelector('video')).toBeNull();
    expect(el.querySelector('[data-testid="class-notes"]')!.textContent).toContain('One\nTwo');
    expect(textOf(el)).toContain('recaps.addedBy');
    expect(textOf(el)).not.toContain('recaps.until');
  });

  it('says when it is not available any more, and tries again when it could not be loaded', async () => {
    const { el } = await render('99', recapsList());
    expect(textOf(el)).toContain('recaps.notFound');
    TestBed.resetTestingModule();
    const list = vi.fn().mockRejectedValueOnce(new Error('offline'));
    const failed = await render('5', list);
    expect(textOf(failed.el)).toContain('common.loadFailed');
    expect(textOf(failed.el)).not.toContain('recaps.notFound');
    list.mockResolvedValue(recapsList({ data: [recap()] }));
    clickButton(failed.el, 'common.tryAgain');
    await settle(failed.fixture);
    expect(failed.el.querySelector('video')).not.toBeNull();
  });

  it('says that its class was cancelled', async () => {
    const { el } = await render(
      '5',
      recapsList({ data: [notes({ cancelled: true, missed: true })] }),
    );
    expect(textOf(el)).toContain('calendar.cancelled');
    expect(textOf(el)).not.toContain('recaps.missed');
  });
});
