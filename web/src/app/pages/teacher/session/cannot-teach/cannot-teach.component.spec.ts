import { TestBed } from '@angular/core/testing';
import { TeacherSessionDetail } from '../../../../core/school.model';
import { TeacherApiService } from '../../../../core/teacher-api.service';
import {
  clickButton,
  formDialogs,
  mockNotify,
  mockService,
  provideTestApp,
  settle,
  textOf,
} from '../../../../../testing/providers';
import { teacherSessionDetail } from '../../../../../testing/teacher.fixtures';
import { CannotTeachComponent } from './cannot-teach.component';

describe('CannotTeachComponent', () => {
  function render(over: Partial<TeacherSessionDetail>, ...answers: unknown[]) {
    const api = mockService(TeacherApiService, { cannotTeach: {}, canTeach: {} });
    const notify = mockNotify();
    TestBed.configureTestingModule({
      imports: [CannotTeachComponent],
      providers: [
        provideTestApp(),
        api.provider,
        notify.provider,
        formDialogs(...answers).provider,
      ],
    });
    const fixture = TestBed.createComponent(CannotTeachComponent);
    fixture.componentRef.setInput('session', teacherSessionDetail(over));
    fixture.detectChanges();
    const changed = vi.fn();
    fixture.componentInstance.changed.subscribe(changed);
    const el = fixture.nativeElement as HTMLElement;
    return { fixture, el, changed, api: api.mock, notify: notify.mock };
  }
  const my_absence = {
    id: 3,
    user_id: 3,
    name: 'Lucía',
    note: 'Fever',
    handled: false,
    replaced: false,
  };

  it('tells the school, with a note, once it is confirmed', async () => {
    const { fixture, el, changed, api, notify } = render({}, undefined, { note: 'Fever' });
    clickButton(el, 'teacher.cannot');
    await settle(fixture);
    expect(api.cannotTeach).not.toHaveBeenCalled();
    clickButton(el, 'teacher.cannot');
    await settle(fixture);
    expect(api.cannotTeach).toHaveBeenCalledWith(100, 'Fever');
    expect(notify.success).toHaveBeenCalledWith('teacher.cannotSent');
    expect(changed).toHaveBeenCalledTimes(1);
  });

  it('shows what was told and takes it back', async () => {
    const { fixture, el, changed, api, notify } = render({ my_absence }, false, true, true);
    expect(textOf(el)).toContain('Fever');
    expect(textOf(el)).toContain('teacher.cannotWaiting');
    clickButton(el, 'teacher.can');
    await settle(fixture);
    expect(api.canTeach).not.toHaveBeenCalled();
    clickButton(el, 'teacher.can');
    await settle(fixture);
    expect(api.canTeach).toHaveBeenCalledWith(100);
    expect(changed).toHaveBeenCalledTimes(1);
    api.canTeach.mockRejectedValue(new Error('x'));
    clickButton(el, 'teacher.can');
    await settle(fixture);
    expect(notify.error).toHaveBeenCalled();
  });

  it('says once the school has sorted it out', () => {
    const { el } = render({ my_absence: { ...my_absence, note: null, handled: true } });
    expect(textOf(el)).toContain('teacher.cannotSettled');
  });

  it('says when someone else teaches it: there is nothing left to take back', () => {
    const { el } = render({ mine: false, my_absence: { ...my_absence, replaced: true } });
    expect(textOf(el)).toContain('teacher.cannotReplaced');
    expect(el.querySelector('button')).toBeNull();
  });
});
