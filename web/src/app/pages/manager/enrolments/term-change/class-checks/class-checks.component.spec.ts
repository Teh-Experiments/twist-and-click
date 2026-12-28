import { TestBed } from '@angular/core/testing';
import { classSummary, classWithCounts } from '../../../../../../testing/fixtures';
import { provideTestApp, textOf } from '../../../../../../testing/providers';
import { ClassCheck } from '../term-change.utils';
import { ClassChecksComponent } from './class-checks.component';

describe('ClassChecksComponent', () => {
  it('says what to look at in each class, and opens it in Enrolments', () => {
    TestBed.configureTestingModule({
      imports: [ClassChecksComponent],
      providers: [provideTestApp()],
    });
    const none = { leader: 0, follower: 0, both: 0, total: 0 };
    const check = (id: number, over: Partial<ClassCheck>): ClassCheck => ({
      c: classWithCounts({ id }),
      gap: null,
      few: false,
      over: false,
      ...over,
    });
    const fixture = TestBed.createComponent(ClassChecksComponent);
    fixture.componentRef.setInput('termId', 8);
    fixture.componentRef.setInput('requests', 1);
    fixture.componentRef.setInput('term', 'Spring');
    fixture.componentRef.setInput('later', [
      { studentId: 5, name: 'Ana', c: classSummary({ id: 9 }) },
    ]);
    fixture.componentRef.setInput('checks', [
      check(1, {
        c: classWithCounts({ id: 1, capacity: 8 }),
        gap: { role: 'leader', count: 2 },
        over: true,
      }),
      check(2, { gap: { role: 'follower', count: 1 }, few: true }),
      check(3, { c: classWithCounts({ id: 3, counts: none }), few: true }),
    ]);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const rows = [...el.querySelectorAll<HTMLElement>('a')];
    expect(rows.map((a) => a.getAttribute('href'))).toEqual([
      '/manager/enrolments?inTerm=8',
      '/manager/enrolments?inTerm=8&openClass=9',
      '/manager/enrolments?inTerm=8&openClass=1',
      '/manager/enrolments?inTerm=8&openClass=2',
      '/manager/enrolments?inTerm=8&openClass=3',
    ]);
    expect(textOf(rows[0])).toContain('termChange.check.requests.one');
    expect(textOf(rows[1])).toContain('termChange.check.addedLater');
    expect(textOf(rows[2])).toContain('enrolments.overCapacity');
    expect(textOf(rows[2])).toContain('enrolments.missingLeader');
    expect(textOf(rows[3])).toContain('termChange.check.few.other');
    expect(textOf(rows[3])).toContain('enrolments.missingFollower');
    expect(textOf(rows[4])).toContain('termChange.check.nobody');
  });
});
