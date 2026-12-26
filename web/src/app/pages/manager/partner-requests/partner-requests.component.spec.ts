import { TestBed } from '@angular/core/testing';
import { partnerRequestToApprove } from '../../../../testing/partners.fixtures';
import {
  choose,
  clickButton,
  findButton,
  mockDialogs,
  mockNotify,
  mockService,
  provideTestApp,
  settle,
  textOf,
  UNUSED,
} from '../../../../testing/providers';
import { CouplesApiService } from '../../../core/couples-api.service';
import { PartnerRequestsComponent } from './partner-requests.component';

describe('PartnerRequestsComponent', () => {
  let answers: boolean[] = [];
  beforeEach(() => (answers = []));

  async function render(...data: (ReturnType<typeof partnerRequestToApprove> | Error)[]) {
    const dialogs = mockDialogs(...answers);
    const requests = vi.fn().mockResolvedValue({ data: [] });
    if (data[0] instanceof Error) requests.mockRejectedValueOnce(data[0]);
    else requests.mockResolvedValueOnce({ data });
    const api = mockService(CouplesApiService, { requests, approve: UNUSED, reject: UNUSED });
    const notify = mockNotify();
    TestBed.configureTestingModule({
      imports: [PartnerRequestsComponent],
      providers: [provideTestApp(), api.provider, notify.provider, dialogs.provider],
    });
    const fixture = TestBed.createComponent(PartnerRequestsComponent);
    const answered = vi.fn();
    fixture.componentInstance.answered.subscribe(answered);
    fixture.detectChanges();
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    return { fixture, el, api: api.mock, notify: notify.mock, answered };
  }

  it('shows nothing without requests', async () => {
    const { el } = await render();
    expect(textOf(el).trim()).toBe('');
  });

  it('approves a couple, enrolling the partner in the role picked', async () => {
    const { el, fixture, api, answered, notify } = await render(partnerRequestToApprove());
    expect(textOf(el)).toContain('partners.bothAgree');
    choose(el, 'app-select', 'roles.both');
    await settle(fixture);
    clickButton(el, 'partners.approve');
    await settle(fixture);
    expect(api.approve).toHaveBeenCalledWith(71, 'both');
    expect(answered).toHaveBeenCalledTimes(1);
    expect(notify.success).toHaveBeenCalledWith('partners.approved');
    expect(el.querySelector('[data-testid=partner-request]')).toBeNull();
  });

  it('needs no role for a partner already in the class, and asks before skipping their answer', async () => {
    answers = [false, true];
    const { el, fixture, api, answered, notify } = await render(
      partnerRequestToApprove({ status: 'pending', partner_in_class: true }),
    );
    expect(el.querySelector('app-select')).toBeNull();
    expect(textOf(el)).toContain('partners.waitingFor');
    api.approve.mockRejectedValue(new Error('x'));
    clickButton(el, 'partners.approveEarly');
    await settle(fixture);
    expect(api.approve).not.toHaveBeenCalled();
    clickButton(el, 'partners.approveEarly');
    await settle(fixture);
    expect(api.approve).toHaveBeenCalledWith(71, null);
    expect(notify.error).toHaveBeenCalledTimes(1);
    expect(answered).not.toHaveBeenCalled();
  });

  it('can only decline while nobody has the address, after asking', async () => {
    answers = [false, true];
    const { el, fixture, api, answered } = await render(partnerRequestToApprove({ partner: null }));
    expect(textOf(el)).toContain('partners.unknown');
    expect((findButton(el, 'partners.approve') as HTMLButtonElement).disabled).toBe(true);
    clickButton(el, 'partners.decline');
    await settle(fixture);
    expect(api.reject).not.toHaveBeenCalled();
    clickButton(el, 'partners.decline');
    await settle(fixture);
    expect(api.reject).toHaveBeenCalledWith(71);
    expect(answered).toHaveBeenCalledTimes(1);
  });

  it('shows only the first ones where there is little room, and the rest behind a button', async () => {
    const { el, fixture } = await render(...[1, 2, 3].map((id) => partnerRequestToApprove({ id })));
    const rows = () => el.querySelectorAll('[data-testid=partner-request]').length;
    expect(rows()).toBe(3);
    expect(el.querySelector('[data-testid=more-requests]')).toBeNull();
    fixture.componentRef.setInput('rowsShown', 2);
    await settle(fixture);
    expect(rows()).toBe(2);
    clickButton(el, 'dashboard.moreAttention');
    await settle(fixture);
    expect(rows()).toBe(3);
    clickButton(el, 'dashboard.lessAttention');
    await settle(fixture);
    expect(rows()).toBe(2);
  });

  it('reports a failed load', async () => {
    const { fixture, api, notify } = await render();
    api.requests.mockRejectedValue(new Error('x'));
    await fixture.componentInstance['requests'].reload();
    expect(notify.error).toHaveBeenCalledTimes(1);
  });

  it('offers to try again when they could not be loaded', async () => {
    const { el, fixture, api } = await render(new Error('x'));
    expect(textOf(el)).toContain('common.loadFailed');
    api.requests.mockResolvedValue({ data: [partnerRequestToApprove()] });
    clickButton(el, 'common.tryAgain');
    await settle(fixture);
    expect(el.querySelector('[data-testid=partner-request]')).not.toBeNull();
  });
});
