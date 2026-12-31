import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { WaitlistApiService } from '../../../../../core/waitlist-api.service';
import { classSummary } from '../../../../../../testing/fixtures';
import {
  choose,
  clickButton,
  mockService,
  optionsOf,
  provideDialog,
  provideTestApp,
  settle,
  textOf,
} from '../../../../../../testing/providers';
import { termPlaces, waitlistEntry } from '../../../../../../testing/waitlist.fixtures';
import { PlaceDialogComponent, PlaceDialogData } from './place-dialog.component';

describe('PlaceDialogComponent', () => {
  const emails = { sent: 1, mail_configured: true };

  async function render(over: Partial<PlaceDialogData> = {}) {
    const api = mockService(WaitlistApiService, {
      givePlace: vi.fn().mockResolvedValue({ emails }),
    });
    const dialog = provideDialog({
      entry: waitlistEntry(),
      danceClass: classSummary(),
      terms: [termPlaces(), termPlaces({ id: 8, name: 'Winter', free: 2 })],
      ...over,
    });
    TestBed.configureTestingModule({
      imports: [PlaceDialogComponent],
      providers: [provideTestApp(), api.provider, dialog.providers],
    });
    const fixture = TestBed.createComponent(PlaceDialogComponent);
    fixture.detectChanges();
    await settle(fixture);
    return { fixture, el: fixture.nativeElement as HTMLElement, api: api.mock, ref: dialog.ref };
  }

  it('enrols them in the first term with a place, in the role they wait with, and tells them', async () => {
    const { fixture, el, api, ref } = await render();
    expect(optionsOf(el, '#place-term')).toEqual([
      'Autumn: waitlist.full',
      'Winter: waitlist.free.other',
    ]);
    expect(el.querySelector('[data-testid=over]')).toBeNull();
    clickButton(el, 'waitlist.giveDo');
    await settle(fixture);
    expect(api.givePlace).toHaveBeenCalledWith(3, { term_id: 8, role: 'follower', notify: true });
    expect(ref.close).toHaveBeenCalledWith({ emails });
  });

  it('warns about a full term, and lets the manager change the rest', async () => {
    const { fixture, el, api } = await render();
    choose(el, '#place-term', 'Autumn');
    choose(el, '#place-role', 'roles.both');
    el.querySelector<HTMLElement>('#place-notify')!.click();
    await settle(fixture);
    expect(el.querySelector('[data-testid=over]')).not.toBeNull();
    clickButton(el, 'waitlist.giveDo');
    await settle(fixture);
    expect(api.givePlace).toHaveBeenCalledWith(3, { term_id: 7, role: 'both', notify: false });
  });

  it('warns about a term with no place left for their role, until it is another', async () => {
    const { fixture, el } = await render({
      terms: [termPlaces({ free: 2, full_for: ['follower'] })],
    });
    const over = () => el.querySelector<HTMLElement>('[data-testid=over]');
    expect(textOf(over()!).trim()).toBe('waitlist.overRole.follower');
    choose(el, '#place-role', 'roles.leader');
    await settle(fixture);
    expect(over()).toBeNull();
  });

  it('asks for no role in a class without them, and says why it was refused', async () => {
    const solo = classSummary({
      discipline: { id: 2, name: 'Solo', partnered: false, colour: null },
    });
    const { fixture, el, api, ref } = await render({
      danceClass: solo,
      entry: waitlistEntry({ role: null }),
    });
    expect(el.querySelector('#place-role')).toBeNull();
    api.givePlace.mockRejectedValue(
      new HttpErrorResponse({ status: 422, error: { message: 'Another class at that time.' } }),
    );
    clickButton(el, 'waitlist.giveDo');
    await settle(fixture);
    expect(api.givePlace).toHaveBeenCalledWith(3, { term_id: 8, role: null, notify: true });
    expect(textOf(el.querySelector('[role=alert]')!)).toContain('Another class at that time.');
    clickButton(el, 'common.cancel');
    expect(ref.close).toHaveBeenCalledWith();
  });
});
