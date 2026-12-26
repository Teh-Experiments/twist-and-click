import { TestBed } from '@angular/core/testing';
import { TranslateService } from '@ngx-translate/core';
import { myPartnerRequests, partnerRequest } from '../../../../testing/partners.fixtures';
import {
  clickButton,
  mockDialogs,
  mockNotify,
  mockService,
  provideTestApp,
  settle,
  textOf,
  StandIns,
  UNUSED,
} from '../../../../testing/providers';
import { StudentApiService } from '../../../core/student-api.service';
import { StudentPartnersService } from '../../../core/student-partners.service';
import { PartnerAsksComponent } from './partner-asks.component';

describe('PartnerAsksComponent', () => {
  async function render(answerPartner: StandIns<StudentApiService>['answerPartner'] = UNUSED) {
    const received = [partnerRequest({ from: 'Ana' })];
    const api = mockService(StudentApiService, {
      partnerRequests: vi
        .fn()
        .mockResolvedValueOnce(myPartnerRequests({ received }))
        .mockResolvedValue(
          myPartnerRequests({ accepted: [partnerRequest({ from: 'Ana', status: 'accepted' })] }),
        ),
      answerPartner,
      clearPartnerRequest: UNUSED,
    });
    const dialogs = mockDialogs(false, true);
    const notify = mockNotify();
    TestBed.configureTestingModule({
      imports: [PartnerAsksComponent],
      providers: [provideTestApp(), api.provider, notify.provider, dialogs.provider],
    });
    const fixture = TestBed.createComponent(PartnerAsksComponent);
    await TestBed.inject(StudentPartnersService).refresh();
    fixture.detectChanges();
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    return { fixture, el, api: api.mock, notify: notify.mock };
  }

  it('accepts a request, which then waits for the school', async () => {
    const { el, fixture, api, notify } = await render();
    expect(textOf(el)).toContain('partners.asksYou');
    clickButton(el, 'partners.accept');
    await settle(fixture);
    expect(api.answerPartner).toHaveBeenCalledWith(70, true);
    expect(notify.success).toHaveBeenCalledWith('partners.youAccepted');
    expect(el.querySelector('[data-testid=partner-ask]')).toBeNull();
    expect(textOf(el.querySelector('[data-testid=partner-waiting]')!)).toContain(
      'partners.waitingSchool',
    );
  });

  it('says which term the one waiting for the school is for', async () => {
    const { el, fixture } = await render();
    TestBed.inject(TranslateService).setTranslation('es', {
      partners: { waitingSchool: 'With {{name}} in {{term}}' },
    });
    clickButton(el, 'partners.accept');
    await settle(fixture);
    expect(textOf(el.querySelector('[data-testid=partner-waiting]')!)).toContain(
      `With Ana in ${partnerRequest().term.name}`,
    );
  });

  it('declines one', async () => {
    const { el, fixture, api, notify } = await render();
    clickButton(el, 'partners.decline');
    await settle(fixture);
    expect(api.answerPartner).toHaveBeenCalledWith(70, false);
    expect(notify.success).toHaveBeenCalledWith('partners.youDeclined');
  });

  it('says why an answer failed and looks again', async () => {
    const { el, fixture, api, notify } = await render(vi.fn().mockRejectedValue(new Error('x')));
    clickButton(el, 'partners.accept');
    await settle(fixture);
    expect(notify.error).toHaveBeenCalledTimes(1);
    expect(api.partnerRequests).toHaveBeenCalledTimes(2);
  });

  it('changes a yes to a no after asking, while the school has not confirmed it', async () => {
    const { el, fixture, api, notify } = await render();
    clickButton(el, 'partners.accept');
    await settle(fixture);
    clickButton(el, 'partners.unaccept');
    await settle(fixture);
    expect(api.answerPartner).toHaveBeenCalledTimes(1);
    clickButton(el, 'partners.unaccept');
    await settle(fixture);
    expect(api.answerPartner).toHaveBeenLastCalledWith(70, false);
    expect(notify.success).toHaveBeenLastCalledWith('partners.youDeclined');
  });

  it('says that their own ended with the term, until they hide it', async () => {
    const { el, fixture, api } = await render();
    TestBed.inject(StudentPartnersService).sent.set([
      partnerRequest(),
      partnerRequest({ id: 71, status: 'expired' }),
    ]);
    await settle(fixture);
    const lines = el.querySelectorAll<HTMLElement>('[data-testid=partner-expired]');
    expect(lines).toHaveLength(1);
    expect(textOf(lines[0])).toContain('partners.sentExpired');
    clickButton(lines[0], 'partners.hide');
    await settle(fixture);
    expect(api.clearPartnerRequest).toHaveBeenCalledWith(71);
  });
});
