import { TestBed } from '@angular/core/testing';
import { dashboardSession } from '../../../../../testing/fixtures';
import { provideTestApp, textOf } from '../../../../../testing/providers';
import { UpcomingDay } from '../manager-home.service';
import { NextDaysComponent } from './next-days.component';

describe('NextDaysComponent', () => {
  function render(days: UpcomingDay[]) {
    TestBed.configureTestingModule({
      imports: [NextDaysComponent],
      providers: [provideTestApp()],
    });
    const fixture = TestBed.createComponent(NextDaysComponent);
    fixture.componentRef.setInput('days', days);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('lists each class of a day with a link, and a holiday as one line', () => {
    const el = render([
      {
        date: '2026-12-20',
        label: 'Sunday 20',
        holiday: null,
        sessions: [dashboardSession({ id: 3 })],
      },
      {
        date: '2026-12-25',
        label: 'Friday 25',
        holiday: 'Christmas',
        sessions: [dashboardSession({ id: 4, status: 'cancelled', cancel_reason: 'holiday' })],
      },
    ]);
    expect(el.querySelector('a')!.getAttribute('href')).toBe('/manager/sessions/3');
    expect(textOf(el)).toContain('Sunday 20');
    expect(textOf(el)).toContain('dashboard.holidayLine');
    expect(el.querySelectorAll('a')).toHaveLength(1);
  });
});
