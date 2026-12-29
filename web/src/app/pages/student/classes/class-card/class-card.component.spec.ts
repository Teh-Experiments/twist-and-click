import { TestBed } from '@angular/core/testing';
import { MyClass } from '../../../../core/models/student-classes.model';
import { StudentApiService } from '../../../../core/student-api.service';
import { enrolment, studentSession } from '../../../../../testing/fixtures';
import { clickButton, mockService, provideTestApp, textOf } from '../../../../../testing/providers';
import {
  myClass,
  myClassStats,
  scheduleChange,
} from '../../../../../testing/student-classes.fixtures';
import { ClassCardComponent } from './class-card.component';

describe('ClassCardComponent', () => {
  function render(item: MyClass) {
    TestBed.configureTestingModule({
      imports: [ClassCardComponent],
      providers: [provideTestApp(), mockService(StudentApiService, {}).provider],
    });
    const fixture = TestBed.createComponent(ClassCardComponent);
    fixture.componentRef.setInput('item', item);
    const report = vi.fn();
    const withdraw = vi.fn();
    fixture.componentInstance.report.subscribe(report);
    fixture.componentInstance.withdraw.subscribe(withdraw);
    fixture.detectChanges();
    return { el: fixture.nativeElement as HTMLElement, report, withdraw };
  }

  it('shows the class, its next date and how it is going, and opens its page', () => {
    const { el, report } = render(myClass());
    const text = textOf(el);
    expect(text).toContain('Lindy Hop · Beginners');
    expect(text).toContain('roles.is');
    expect(text).toContain('myClasses.next');
    expect(text).toContain('myClasses.danced');
    expect(text).toContain('myClasses.left.other');
    expect(el.querySelector('a')!.getAttribute('href')).toBe('/student/classes/10?term=7');
    clickButton(el, 'absences.cantAttend');
    expect(report).toHaveBeenCalledTimes(1);
  });

  it('says when its day, time or room is going to change', () => {
    expect(render(myClass()).el.querySelector('[data-testid="change"]')).toBeNull();
    TestBed.resetTestingModule();
    const { el } = render(myClass({ change: scheduleChange }));
    expect(textOf(el.querySelector('[data-testid="change"]')!)).toContain('myClasses.changes');
  });

  it("withdraws a notice, and says when the partner isn't coming", () => {
    const { el, withdraw } = render(
      myClass({
        next: studentSession({
          absence: { id: 1, late: false, noticed_at: '2026-12-21T10:00:00Z' },
          can_withdraw: true,
          partner: { name: 'Ana', coming: false },
        }),
      }),
    );
    expect(textOf(el)).toContain('partners.notComing');
    clickButton(el, 'absences.withdraw');
    expect(withdraw).toHaveBeenCalledTimes(1);
  });

  it('counts the dates left only once the term has started', () => {
    const term = { ...enrolment().term!, starts_on: '2999-01-07', ends_on: '2999-03-31' };
    const { el } = render(
      myClass({
        enrolment: enrolment({ term }),
        stats: myClassStats({ held: 0, left: 13 }),
        dates: [{ id: 1, date: '2999-01-12', state: 'ahead' }],
      }),
    );
    expect(textOf(el)).toContain('myClasses.notStarted');
    expect(textOf(el)).not.toContain('myClasses.left');
  });

  it('copes with a term that is over or not started, and a class without roles', () => {
    const { el } = render(
      myClass({
        enrolment: enrolment({ role: null }),
        next: null,
        stats: myClassStats({ held: 0, left: 0 }),
        dates: [{ id: 1, date: '2020-01-07', state: 'cancelled' }],
      }),
    );
    const text = textOf(el);
    expect(text).toContain('myClasses.noNext');
    expect(text).toContain('myClasses.notStarted');
    expect(text).not.toContain('myClasses.left');
    expect(text).not.toContain('roles.');
  });

  it('does not say that a class has not started when a pause left its dates out', () => {
    const { el } = render(
      myClass({
        stats: myClassStats({ held: 0, danced: 0, left: 1 }),
        dates: [
          { id: 1, date: '2020-01-07', state: 'away' },
          { id: 2, date: '2999-01-14', state: 'ahead' },
        ],
      }),
    );
    expect(textOf(el)).toContain('myClasses.noneCounted');
    expect(textOf(el)).not.toContain('myClasses.notStarted');
  });
});
