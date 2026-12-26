import { TestBed } from '@angular/core/testing';
import { SessionDetail, TeacherAbsence } from '../../../../core/school.model';
import { sessionDetail } from '../../../../../testing/fixtures';
import { clickButton, provideTestApp, textOf } from '../../../../../testing/providers';
import { DateNoticesComponent } from './date-notices.component';

describe('DateNoticesComponent', () => {
  const away: TeacherAbsence = {
    id: 3,
    user_id: 40,
    name: 'Lucía',
    note: 'I have a fever',
    handled: false,
    replaced: false,
  };
  const usual = {
    start: '18:00',
    end: '19:00',
    duration_minutes: 60,
    room: { id: 4, name: 'Big room' },
  };

  function render(over: Partial<SessionDetail>, open = true) {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [DateNoticesComponent],
      providers: [provideTestApp()],
    });
    const fixture = TestBed.createComponent(DateNoticesComponent);
    fixture.componentRef.setInput('session', sessionDetail(over));
    fixture.componentRef.setInput('open', open);
    fixture.detectChanges();
    return { el: fixture.nativeElement as HTMLElement, page: fixture.componentInstance };
  }

  it('shows who cannot teach it until it is sorted out', () => {
    const { el, page } = render({ teachers_away: [away] });
    expect(textOf(el)).toContain('I have a fever');
    expect(textOf(el)).toContain('session.teacherAwayHelp');
    const settle = vi.fn();
    page.settle.subscribe(settle);
    clickButton(el, 'session.settle');
    expect(settle).toHaveBeenCalledWith(away);

    const settled = render({ teachers_away: [{ ...away, note: null, handled: true }] });
    expect(textOf(settled.el)).toContain('session.teacherAwaySettled');
    expect(textOf(settled.el)).not.toContain('session.teacherAwayHelp');
    clickButton(settled.el, 'session.unsettle');
  });

  it('says the date has its own time, and the way back while it can change', () => {
    const { el, page } = render({ usual });
    const back = vi.fn();
    page.moveBack.subscribe(back);
    clickButton(el, 'session.moveBack');
    expect(back).toHaveBeenCalled();
    expect(textOf(render({ usual }, false).el)).not.toContain('session.moveBack');
  });

  it('offers to choose who teaches it while it can still change', () => {
    const { el, page } = render({ teachers_away: [away] });
    const teachers = vi.fn();
    page.teachers.subscribe(teachers);
    clickButton(el, 'session.teachers.choose');
    expect(teachers).toHaveBeenCalled();
    expect(textOf(render({ teachers_away: [away] }, false).el)).not.toContain(
      'session.teachers.choose',
    );
  });

  it('says who teaches this date alone, and the way back to the usual teachers', () => {
    const own_teachers = { usual: 'Lucía', guest: null };
    const replaced = { teachers_away: [{ ...away, replaced: true }], own_teachers };
    const { el, page } = render(replaced);
    expect(textOf(el)).toContain('session.teacherAwaySettled');
    expect(textOf(el)).toContain('session.teachers.usual');
    expect(textOf(el)).not.toContain('session.settle');
    const back = vi.fn();
    page.teachersBack.subscribe(back);
    clickButton(el, 'session.teachers.back');
    expect(back).toHaveBeenCalled();

    const over = render({ own_teachers: { usual: null, guest: 'Zoe' } }, false);
    expect(textOf(over.el)).toContain('session.teachers.onlyThisDay');
    expect(textOf(over.el)).not.toContain('session.teachers.usual');
    expect(textOf(over.el)).not.toContain('session.teachers.back');
  });

  it('is empty for an ordinary date', () => {
    expect(render({}).el.children.length).toBe(0);
  });
});
