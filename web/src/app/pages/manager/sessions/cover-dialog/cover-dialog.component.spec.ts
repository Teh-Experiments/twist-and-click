import { TestBed } from '@angular/core/testing';
import { CoverOptions, CoverStudent } from '../../../../core/school.model';
import { SessionDatesApiService } from '../../../../core/session-dates-api.service';
import { sessionDetail } from '../../../../../testing/fixtures';
import {
  clickButton,
  mockService,
  provideDialog,
  provideTestApp,
  settle,
  textOf,
} from '../../../../../testing/providers';
import { CoverDialogComponent } from './cover-dialog.component';

describe('CoverDialogComponent', () => {
  const person = (over: Partial<CoverStudent>): CoverStudent => ({
    id: 1,
    name: 'Ana',
    email: 'ana@example.com',
    phone: '600 111 222',
    level: 'Advanced',
    roles: ['follower', 'leader'],
    fit: 'good',
    reasons: [],
    ...over,
  });
  const options: CoverOptions = {
    missing: { role: 'leader', count: 1 },
    students: [
      person({}),
      person({
        id: 2,
        name: 'Ben',
        phone: null,
        level: null,
        roles: [],
        fit: 'other',
        reasons: ['new_style'],
      }),
      person({ id: 3, name: 'Eve', fit: 'unavailable', reasons: ['busy'] }),
    ],
  };

  async function render(coverOptions: unknown = options, cover: unknown = { emails: null }) {
    const answer = (v: unknown) =>
      v instanceof Error ? vi.fn().mockRejectedValue(v) : vi.fn().mockResolvedValue(v);
    const api = mockService(SessionDatesApiService, {
      coverOptions: answer(coverOptions),
      cover: answer(cover),
    });
    const dialog = provideDialog(sessionDetail());
    TestBed.configureTestingModule({
      imports: [CoverDialogComponent],
      providers: [provideTestApp(), api.provider, dialog.providers],
    });
    const fixture = TestBed.createComponent(CoverDialogComponent);
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const radios = () => [...el.querySelectorAll<HTMLInputElement>('input[type=radio]')];
    return { fixture, el, radios, api: api.mock, ref: dialog.ref };
  }

  it('lists who suits the class, with their phone, and adds whoever is chosen', async () => {
    const { fixture, el, radios, api, ref } = await render();
    expect(textOf(el)).toContain('spots.hand.missing.leader.one');
    expect(textOf(el)).toContain('Advanced · roles.both');
    expect(el.querySelector('a[href^="tel:"]')!.getAttribute('href')).toBe('tel:600 111 222');
    expect(radios()).toHaveLength(1);
    radios()[0].click();
    await settle(fixture);
    clickButton(el, 'spots.hand.save');
    await settle(fixture);
    expect(api.cover).toHaveBeenCalledWith(100, 1, true);
    expect(ref.close).toHaveBeenCalledWith({ emails: null });
  });

  it('shows the rest when asked, who cannot come switched off, and adds without an email', async () => {
    const { fixture, el, radios, api } = await render();
    clickButton(el, 'common.showAll');
    await settle(fixture);
    expect(textOf(el)).toContain('spots.hand.reason.new_style');
    expect(radios().map((r) => r.disabled)).toEqual([false, false, true]);
    radios()[1].click();
    el.querySelector<HTMLButtonElement>('#cover-notify')!.click();
    await settle(fixture);
    clickButton(el, 'spots.hand.save');
    await settle(fixture);
    expect(api.cover).toHaveBeenCalledWith(100, 2, false);
    clickButton(el, 'common.showFewer');
    await settle(fixture);
    expect(radios()).toHaveLength(1);
  });

  it('searches among all of them', async () => {
    const { fixture, el } = await render();
    const box = el.querySelector<HTMLInputElement>('input[type=search]')!;
    box.value = 'zzz';
    box.dispatchEvent(new Event('input'));
    await settle(fixture);
    expect(textOf(el)).toContain('spots.hand.noMatch');
    expect(el.querySelector('[data-testid=show-all]')).toBeNull();
  });

  it('says when nobody is missing any more', async () => {
    const { el, ref } = await render({ missing: null, students: [] });
    expect(textOf(el)).toContain('spots.hand.none');
    clickButton(el, 'common.cancel');
    expect(ref.close).toHaveBeenCalledWith();
  });

  it('shows what went wrong, loading or adding', async () => {
    const failed = await render(new Error('x'));
    expect(failed.el.querySelector('[role=alert]')).not.toBeNull();
    TestBed.resetTestingModule();
    const { fixture, el, radios, ref } = await render(options, new Error('x'));
    radios()[0].click();
    await settle(fixture);
    clickButton(el, 'spots.hand.save');
    await settle(fixture);
    expect(el.querySelector('[role=alert]')).not.toBeNull();
    expect(ref.close).not.toHaveBeenCalled();
  });
});
