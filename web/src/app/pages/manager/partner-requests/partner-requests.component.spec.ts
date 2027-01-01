import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { partnerRequestToApprove } from '../../../../testing/partners.fixtures';
import {
  choose,
  clickButton,
  findButton,
  mockDialogs,
  mockNotify,
  provideTestApp,
  textOf,
} from '../../../../testing/providers';
import { PartnerRequestsComponent } from './partner-requests.component';

const LIST = 'api/manager/partner-requests';

/**
 * Lets the page catch up. Not `settle()`: the app is never stable while a
 * request waits for the test to answer it.
 */
async function settle(fixture: { detectChanges(): void }): Promise<void> {
  for (let i = 0; i < 3; i++) {
    await new Promise((r) => setTimeout(r));
    fixture.detectChanges();
  }
}

describe('PartnerRequestsComponent', () => {
  let answers: boolean[] = [];
  beforeEach(() => (answers = []));

  async function render(...data: (ReturnType<typeof partnerRequestToApprove> | Error)[]) {
    const dialogs = mockDialogs(...answers);
    const notify = mockNotify();
    TestBed.configureTestingModule({
      imports: [PartnerRequestsComponent],
      providers: [provideTestApp(), notify.provider, dialogs.provider],
    });
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(PartnerRequestsComponent);
    const answered = vi.fn();
    fixture.componentInstance.answered.subscribe(answered);
    fixture.detectChanges();
    await settle(fixture);
    /** Answers the list the page is asking for. */
    const list = async (...rows: unknown[]) => {
      http.expectOne(LIST).flush({ data: rows });
      await settle(fixture);
    };
    if (data[0] instanceof Error) {
      http.expectOne(LIST).flush({ message: 'x' }, { status: 500, statusText: 'x' });
      await settle(fixture);
    } else await list(...data);
    const el = fixture.nativeElement as HTMLElement;
    return { fixture, el, http, list, notify: notify.mock, answered };
  }

  it('shows nothing without requests', async () => {
    const { el } = await render();
    expect(textOf(el).trim()).toBe('');
  });

  it('approves a couple, enrolling the partner in the role picked', async () => {
    const { el, fixture, http, list, answered, notify } = await render(partnerRequestToApprove());
    expect(textOf(el)).toContain('partners.bothAgree');
    choose(el, 'app-select', 'roles.both');
    await settle(fixture);
    clickButton(el, 'partners.approve');
    await settle(fixture);
    const sent = http.expectOne(`${LIST}/71/approve`);
    expect(sent.request.body).toEqual({ role: 'both' });
    sent.flush({ data: {} });
    await settle(fixture);
    await list();
    expect(answered).toHaveBeenCalledTimes(1);
    expect(notify.success).toHaveBeenCalledWith('partners.approved');
    expect(el.querySelector('[data-testid=partner-request]')).toBeNull();
  });

  it('needs no role for a partner already in the class, and asks before skipping their answer', async () => {
    answers = [false, true];
    const row = partnerRequestToApprove({ status: 'pending', partner_in_class: true });
    const { el, fixture, http, list, answered, notify } = await render(row);
    expect(el.querySelector('app-select')).toBeNull();
    expect(textOf(el)).toContain('partners.waitingFor');
    clickButton(el, 'partners.approveEarly');
    await settle(fixture);
    http.expectNone(`${LIST}/71/approve`);
    clickButton(el, 'partners.approveEarly');
    await settle(fixture);
    const sent = http.expectOne(`${LIST}/71/approve`);
    expect(sent.request.body).toEqual({ role: null });
    sent.flush({ message: 'x' }, { status: 422, statusText: 'x' });
    await settle(fixture);
    await list(row);
    expect(notify.error).toHaveBeenCalledTimes(1);
    expect(answered).not.toHaveBeenCalled();
  });

  it('can only decline while nobody has the address, after asking', async () => {
    answers = [false, true];
    const { el, fixture, http, list, answered } = await render(
      partnerRequestToApprove({ partner: null }),
    );
    expect(textOf(el)).toContain('partners.unknown');
    expect((findButton(el, 'partners.approve') as HTMLButtonElement).disabled).toBe(true);
    clickButton(el, 'partners.decline');
    await settle(fixture);
    http.expectNone(`${LIST}/71`);
    clickButton(el, 'partners.decline');
    await settle(fixture);
    const sent = http.expectOne(`${LIST}/71`);
    expect(sent.request.method).toBe('DELETE');
    sent.flush(null);
    await settle(fixture);
    await list();
    expect(answered).toHaveBeenCalledTimes(1);
  });

  it('shows only the first ones where there is little room, and the rest behind a button', async () => {
    const { el, fixture } = await render(...[1, 2, 3].map((id) => partnerRequestToApprove({ id })));
    const rows = () => el.querySelectorAll('[data-testid=partner-request]').length;
    expect(rows()).toBe(3);
    expect(el.querySelector('[data-testid=show-all]')).toBeNull();
    fixture.componentRef.setInput('rowsShown', 2);
    await settle(fixture);
    expect(rows()).toBe(2);
    clickButton(el, 'common.showAll');
    await settle(fixture);
    expect(rows()).toBe(3);
    clickButton(el, 'common.showFewer');
    await settle(fixture);
    expect(rows()).toBe(2);
  });

  it('keeps the list on screen when loading it again fails', async () => {
    const { el, fixture, http } = await render(partnerRequestToApprove());
    fixture.componentInstance['requests'].reload();
    await settle(fixture);
    http.expectOne(LIST).flush({ message: 'x' }, { status: 500, statusText: 'x' });
    await settle(fixture);
    expect(el.querySelector('[data-testid=partner-request]')).not.toBeNull();
    expect(textOf(el)).not.toContain('common.loadFailed');
  });

  it('offers to try again when they could not be loaded', async () => {
    const { el, fixture, list } = await render(new Error('x'));
    expect(textOf(el)).toContain('common.loadFailed');
    clickButton(el, 'common.tryAgain');
    await settle(fixture);
    await list(partnerRequestToApprove());
    expect(el.querySelector('[data-testid=partner-request]')).not.toBeNull();
  });
});
