import { TestBed } from '@angular/core/testing';
import { TranslateService } from '@ngx-translate/core';
import { enrolment, school } from '../../../../../testing/fixtures';
import { myPartnerRequests, partnerRequest } from '../../../../../testing/partners.fixtures';
import {
  clickButton,
  formDialogs,
  mockNotify,
  mockService,
  provideTestApp,
  settle,
  textOf,
  UNUSED,
} from '../../../../../testing/providers';
import { SessionService } from '../../../../core/session.service';
import { StudentApiService } from '../../../../core/student-api.service';
import { StudentPartnersService } from '../../../../core/student-partners.service';
import { PartnerRequest } from '../../../../core/school.model';
import { ClassPartnerComponent } from './class-partner.component';

describe('ClassPartnerComponent', () => {
  async function render(
    sent: PartnerRequest[] = [],
    over: Parameters<typeof enrolment>[0] = {},
    answers = formDialogs({ email: 'ben@example.com' }),
  ) {
    const api = mockService(StudentApiService, {
      partnerRequests: vi.fn().mockResolvedValue(myPartnerRequests({ sent })),
      askPartner: UNUSED,
      answerPartner: UNUSED,
      clearPartnerRequest: UNUSED,
    });
    const notify = mockNotify();
    const dialogs = answers;
    TestBed.configureTestingModule({
      imports: [ClassPartnerComponent],
      providers: [provideTestApp(), api.provider, notify.provider, dialogs.provider],
    });
    const fixture = TestBed.createComponent(ClassPartnerComponent);
    fixture.componentRef.setInput('enrolment', enrolment(over));
    await TestBed.inject(StudentPartnersService).refresh();
    fixture.detectChanges();
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    return { fixture, el, api: api.mock, notify: notify.mock, dialogs: dialogs.mock };
  }

  it('names the partner, and nothing in a class without roles', async () => {
    const { el } = await render([], { partner: { couple_id: 1, user_id: 2, name: 'Ana' } });
    expect(textOf(el)).toContain('partners.with');
    TestBed.resetTestingModule();
    expect(textOf((await render([], { role: null })).el).trim()).toBe('');
  });

  it('offers nobody to ask once no class is left', async () => {
    const { fixture, el } = await render();
    expect(textOf(el)).toContain('partners.');
    fixture.componentRef.setInput('goesOn', false);
    await settle(fixture);
    expect(textOf(el).trim()).toBe('');
  });

  it('says that a request they accepted waits for the school', async () => {
    const { el, fixture } = await render();
    const waiting = partnerRequest({ from: 'Ana', status: 'accepted' });
    TestBed.inject(StudentPartnersService).accepted.set([waiting]);
    await settle(fixture);
    expect(textOf(el)).toContain('partners.waitingSchool');
    TestBed.inject(TranslateService).setTranslation('es', {
      partners: { waitingSchool: 'With {{name}} in {{term}}' },
    });
    await settle(fixture);
    expect(textOf(el)).toContain(`With Ana in ${waiting.term.name}`);
    expect(textOf(el)).not.toContain('partners.ask');
  });

  it('offers no asking when the school links partners itself, but shows a request already sent', async () => {
    const { el, fixture } = await render();
    TestBed.inject(SessionService).school.set(school({ partner_requests: false }));
    await settle(fixture);
    expect(textOf(el).trim()).toBe('');
    TestBed.inject(StudentPartnersService).sent.set([partnerRequest()]);
    await settle(fixture);
    expect(textOf(el)).toContain('partners.sentPending');
  });

  it('asks for a partner by email', async () => {
    const { el, fixture, api, notify, dialogs } = await render();
    TestBed.inject(TranslateService).setTranslation('es', {
      partners: { askTitle: 'Who, in {{class}} ({{term}})?', ask: 'partners.ask' },
    });
    await settle(fixture);
    clickButton(el, 'partners.ask');
    await settle(fixture);
    expect(api.askPartner).toHaveBeenCalledWith({
      dance_class_id: 10,
      term_id: 7,
      email: 'ben@example.com',
    });
    expect(notify.success).toHaveBeenCalledWith('partners.askSent');
    expect(dialogs.open.mock.calls[0][1]).toMatchObject({
      title: 'Who, in Lindy Hop · Beginners (Autumn)?',
    });
    // Cancelled this time.
    clickButton(el, 'partners.ask');
    await settle(fixture);
    expect(api.askPartner).toHaveBeenCalledTimes(1);
  });

  it('tells how the request is going, and takes it back or hides it', async () => {
    const { el, fixture, api, notify } = await render([
      partnerRequest({ id: 1, dance_class_id: 99 }),
      partnerRequest({ status: 'accepted' }),
    ]);
    expect(textOf(el)).toContain('partners.sentAccepted');
    clickButton(el, 'partners.takeBack');
    await settle(fixture);
    expect(api.clearPartnerRequest).toHaveBeenCalledWith(70);
    api.clearPartnerRequest.mockRejectedValue(new Error('x'));
    clickButton(el, 'partners.takeBack');
    await settle(fixture);
    expect(notify.error).toHaveBeenCalledTimes(1);

    TestBed.resetTestingModule();
    const declined = await render([partnerRequest({ status: 'declined' })]);
    expect(textOf(declined.el)).toContain('partners.sentDeclined');
    expect(textOf(declined.el)).toContain('partners.hide');
  });

  it('changes a yes to a no after asking', async () => {
    const { el, fixture, api, notify } = await render([], {}, formDialogs(false, true, true));
    const waiting = partnerRequest({ from: 'Ana', status: 'accepted' });
    const partners = TestBed.inject(StudentPartnersService);
    partners.accepted.set([waiting]);
    await settle(fixture);
    clickButton(el, 'partners.unaccept');
    await settle(fixture);
    expect(api.answerPartner).not.toHaveBeenCalled();
    clickButton(el, 'partners.unaccept');
    await settle(fixture);
    expect(api.answerPartner).toHaveBeenCalledWith(70, false);
    expect(notify.success).toHaveBeenCalledWith('partners.youDeclined');
    partners.accepted.set([waiting]);
    api.answerPartner.mockRejectedValueOnce(new Error('confirmed'));
    api.partnerRequests.mockClear();
    await settle(fixture);
    clickButton(el, 'partners.unaccept');
    await settle(fixture);
    expect(notify.error).toHaveBeenCalledTimes(1);
    expect(api.partnerRequests).toHaveBeenCalledTimes(1);
  });
});
