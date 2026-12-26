import { TestBed } from '@angular/core/testing';
import { MyClassDate } from '../../../../core/models/student-classes.model';
import { RecapsService } from '../../../../core/recaps.service';
import { clickButton, provideTestApp, textOf } from '../../../../../testing/providers';
import { recap } from '../../../../../testing/recaps.fixtures';
import { heldDate, myClassDate } from '../../../../../testing/student-classes.fixtures';
import { ClassDatesComponent } from './class-dates.component';

describe('ClassDatesComponent', () => {
  function render(sessions: MyClassDate[]) {
    TestBed.configureTestingModule({
      imports: [ClassDatesComponent],
      providers: [provideTestApp()],
    });
    TestBed.inject(RecapsService).recaps.set([recap({ id: 5, session_id: 1 })]);
    const fixture = TestBed.createComponent(ClassDatesComponent);
    fixture.componentRef.setInput('sessions', sessions);
    const report = vi.fn();
    const withdraw = vi.fn();
    fixture.componentInstance.report.subscribe(report);
    fixture.componentInstance.withdraw.subscribe(withdraw);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const list = (key: string) => el.querySelector<HTMLElement>(`[data-testid="${key}-dates"]`);
    return { fixture, el, list, report, withdraw };
  }

  it('acts on a date to come', () => {
    const reported = myClassDate({
      id: 3,
      absence: { id: 9, late: false, noticed_at: '2026-12-21T10:00:00Z' },
      can_withdraw: true,
    });
    const { el, list, report, withdraw } = render([myClassDate({ id: 2 }), reported]);
    expect(list('held')).toBeNull();
    clickButton(el, 'absences.cantAttend');
    expect(report).toHaveBeenCalledWith(expect.objectContaining({ id: 2 }));
    clickButton(el, 'absences.withdraw');
    expect(withdraw).toHaveBeenCalledWith(reported);
  });

  it('says how each date held went, with its recap, the latest first', () => {
    const { list } = render([
      heldDate({ id: 1, date: '2026-12-01', partner: { name: 'Ana', coming: null } }),
      heldDate({ id: 2, date: '2026-12-08', outcome: 'late' }),
      heldDate({
        id: 3,
        date: '2026-12-15',
        outcome: null,
        status: 'cancelled',
        cancel_reason: 'holiday',
        holiday: { id: 1, name: 'Fiesta' },
      }),
    ]);
    const rows = [...list('held')!.querySelectorAll<HTMLElement>('li')];
    expect(textOf(rows[0])).toContain('Fiesta');
    expect(textOf(rows[1])).toContain('myClasses.outcome.late');
    expect(textOf(rows[2])).toContain('myClasses.outcome.danced');
    expect(textOf(rows[2])).toContain('partners.with');
    expect(rows[2].querySelector('a')!.getAttribute('href')).toBe('/student/recaps/5');
    expect(list('upcoming')).toBeNull();
  });

  it('shows the first few dates to come and the rest on demand', () => {
    const { el, fixture, list } = render(
      Array.from({ length: 6 }, (_, i) => myClassDate({ id: i + 1 })),
    );
    const count = () => list('upcoming')!.querySelectorAll('li').length;
    expect(count()).toBe(4);
    clickButton(el, 'myClasses.dates.all');
    fixture.detectChanges();
    expect(count()).toBe(6);
    clickButton(el, 'myClasses.dates.fewer');
    fixture.detectChanges();
    expect(count()).toBe(4);
  });

  it('shows only the last five dates held', () => {
    const { list } = render(
      Array.from({ length: 7 }, (_, i) =>
        heldDate({ id: i + 1, date: `2026-12-0${i + 1}`, outcome: i < 2 ? 'late' : 'danced' }),
      ),
    );
    const held = list('held')!;
    expect(held.querySelectorAll('li').length).toBe(5);
    expect(textOf(held)).not.toContain('myClasses.outcome.late');
    expect(held.querySelector('button')).toBeNull();
  });
});
