import { TestBed } from '@angular/core/testing';
import { StudentApiService } from '../../../../core/student-api.service';
import { wrapUp } from '../../../../../testing/fixtures';
import {
  mockDialogs,
  mockService,
  provideTestApp,
  settle,
  textOf,
  StandIns,
} from '../../../../../testing/providers';
import { TermCardDialogComponent } from '../term-card-dialog.component';
import { TermOfferComponent } from './term-offer.component';

describe('TermOfferComponent', () => {
  async function render(summary: StandIns<StudentApiService>['termSummary']) {
    const api = mockService(StudentApiService, { termSummary: summary });
    const dialogs = mockDialogs();
    TestBed.configureTestingModule({
      imports: [TermOfferComponent],
      providers: [provideTestApp(), api.provider, dialogs.provider],
    });
    const fixture = TestBed.createComponent(TermOfferComponent);
    fixture.detectChanges();
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    return {
      el,
      offer: el.querySelector<HTMLElement>('[data-testid=term-offer]'),
      dialogs: dialogs.mock,
    };
  }

  it('offers the term in a picture near its end', async () => {
    const { offer, dialogs } = await render(vi.fn().mockResolvedValue(wrapUp()));
    expect(textOf(offer!)).toContain('wrapUp.offer');
    expect(textOf(offer!)).toContain('wrapUp.offerHelp.other');
    offer!.click();
    expect(dialogs.open).toHaveBeenCalledWith(TermCardDialogComponent, { termId: 4 });
  });

  it('stays out of the way the rest of the time', async () => {
    expect((await render(vi.fn().mockResolvedValue(wrapUp({ offered: false })))).offer).toBeNull();
    TestBed.resetTestingModule();
    const none = wrapUp({ summary: { ...wrapUp().summary, danced: 0 } });
    expect((await render(vi.fn().mockResolvedValue(none))).offer).toBeNull();
    TestBed.resetTestingModule();
    expect((await render(vi.fn().mockRejectedValue(new Error('x')))).offer).toBeNull();
  });
});
