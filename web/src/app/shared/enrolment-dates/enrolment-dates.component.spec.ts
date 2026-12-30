import { TestBed } from '@angular/core/testing';
import { enrolment } from '../../../testing/fixtures';
import { provideTestApp, textOf } from '../../../testing/providers';
import { SchoolClockService } from '../../core/school-clock.service';
import { Enrolment } from '../../core/school.model';
import { EnrolmentDatesComponent } from './enrolment-dates.component';

describe('EnrolmentDatesComponent', () => {
  function render(over: Partial<Enrolment>, others: Enrolment[] = []) {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideTestApp()] });
    TestBed.inject(SchoolClockService).now.set(Date.parse('2026-12-19T12:00:00Z'));
    const fixture = TestBed.createComponent(EnrolmentDatesComponent);
    const shown = enrolment({ starts_on: null, ends_on: null, ...over });
    fixture.componentRef.setInput('enrolment', shown);
    fixture.componentRef.setInput('among', [shown, ...others]);
    fixture.detectChanges();
    return textOf(fixture.nativeElement).trim();
  }

  it('says the first and last day that are not the term’s', () => {
    expect(render({})).toBe('');
    expect(render({ starts_on: '2026-11-02' })).toBe('enrolments.fromDate');
    expect(render({ starts_on: '2026-11-02', ends_on: '2026-12-24' })).toMatch(
      /^enrolments\.fromDate\s+·\s+enrolments\.untilDate$/,
    );
  });

  it('says that they left, or that they only changed role', () => {
    const left = { role: 'leader', ends_on: '2026-12-01' } as const;
    expect(render(left)).toBe('enrolments.leftOn');
    const since = enrolment({ id: 99, role: 'follower', starts_on: '2026-12-02', ends_on: null });
    expect(render(left, [since])).toBe('enrolments.changedRole');
  });
});
