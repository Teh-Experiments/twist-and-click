import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { FullClass } from '../../../../../core/school.model';
import { StudentApiService } from '../../../../../core/student-api.service';
import { classSummary } from '../../../../../../testing/fixtures';
import {
  UNUSED,
  choose,
  clickButton,
  findButton,
  mockService,
  optionsOf,
  provideDialog,
  provideTestApp,
  settle,
  textOf,
} from '../../../../../../testing/providers';
import { fullClass } from '../../../../../../testing/waitlist.fixtures';
import { JoinWaitlistDialogComponent } from './join-waitlist-dialog.component';

describe('JoinWaitlistDialogComponent', () => {
  const solo = fullClass({
    class: classSummary({
      id: 12,
      discipline: { id: 2, name: 'Solo', partnered: false, colour: null },
    }),
    roles: [],
    role: null,
  });

  async function render(full: FullClass[]) {
    const api = mockService(StudentApiService, { joinWaitlist: UNUSED });
    const dialog = provideDialog({ full });
    TestBed.configureTestingModule({
      imports: [JoinWaitlistDialogComponent],
      providers: [provideTestApp(), api.provider, dialog.providers],
    });
    const fixture = TestBed.createComponent(JoinWaitlistDialogComponent);
    fixture.detectChanges();
    await settle(fixture);
    return { fixture, el: fixture.nativeElement as HTMLElement, api: api.mock, ref: dialog.ref };
  }

  const submit = (el: HTMLElement) => findButton(el, 'waitlist.joinDo') as HTMLButtonElement;

  it('joins the only full class in the role they usually have', async () => {
    const { fixture, el, api, ref } = await render([fullClass()]);
    submit(el).click();
    await settle(fixture);
    expect(api.joinWaitlist).toHaveBeenCalledWith({
      dance_class_id: classSummary().id,
      role: 'follower',
    });
    expect(ref.close).toHaveBeenCalledWith(true);
  });

  it('asks which class, and for a role only where there are roles', async () => {
    const { fixture, el, api } = await render([fullClass({ role: null }), solo]);
    submit(el).click();
    await settle(fixture);
    expect(el.querySelectorAll('app-field-error p')).toHaveLength(1);
    expect(el.querySelector('#join-role')).toBeNull();
    choose(el, '#join-class', 'Lindy');
    await settle(fixture);
    submit(el).click();
    await settle(fixture);
    expect(api.joinWaitlist).not.toHaveBeenCalled();
    choose(el, '#join-role', 'roles.leader');
    await settle(fixture);
    choose(el, '#join-class', 'Solo');
    await settle(fixture);
    expect(el.querySelector('#join-role')).toBeNull();
    submit(el).click();
    await settle(fixture);
    expect(api.joinWaitlist).toHaveBeenCalledWith({ dance_class_id: 12, role: null });
  });

  it('offers only the role with no place left, and says that the other has some', async () => {
    const { el } = await render([fullClass({ roles: ['follower'] })]);
    expect(optionsOf(el, '#join-role')).toEqual(['roles.follower']);
    expect(textOf(el.querySelector('[data-testid=open-role]')!)).toContain(
      'waitlist.placesFor.leader',
    );
    TestBed.resetTestingModule();
    const leaders = await render([fullClass({ roles: ['leader'], role: null })]);
    expect(textOf(leaders.el.querySelector('[data-testid=open-role]')!)).toContain(
      'waitlist.placesFor.follower',
    );
    TestBed.resetTestingModule();
    const all = await render([fullClass()]);
    expect(all.el.querySelector('[data-testid=open-role]')).toBeNull();
  });

  it('says why it was refused', async () => {
    const { fixture, el, api, ref } = await render([solo]);
    api.joinWaitlist.mockRejectedValue(
      new HttpErrorResponse({ status: 422, error: { message: 'This class has places left.' } }),
    );
    submit(el).click();
    await settle(fixture);
    expect(textOf(el.querySelector('[role=alert]')!)).toContain('This class has places left.');
    clickButton(el, 'common.cancel');
    expect(ref.close).toHaveBeenCalledWith(false);
  });
});
