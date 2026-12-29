import { TestBed } from '@angular/core/testing';
import { SessionDetail } from '../../../core/school.model';
import { covering, rosterStudent, sessionDetail, visitor } from '../../../../testing/fixtures';
import { clickButton, provideTestApp, textOf } from '../../../../testing/providers';
import { SessionRosterComponent } from './session-roster.component';

describe('SessionRosterComponent', () => {
  function render(session: SessionDetail, held = false) {
    TestBed.configureTestingModule({
      imports: [SessionRosterComponent],
      providers: [provideTestApp()],
    });
    const fixture = TestBed.createComponent(SessionRosterComponent);
    fixture.componentRef.setInput('session', session);
    fixture.componentRef.setInput('held', held);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    return { el, fixture, component: fixture.componentInstance };
  }

  it('lists who is coming and who is not, and passes on the actions', () => {
    const { el, component } = render(sessionDetail());
    const mark = vi.fn();
    const remove = vi.fn();
    const release = vi.fn();
    component.markAbsent.subscribe(mark);
    component.removeAbsence.subscribe(remove);
    component.release.subscribe(release);
    expect(textOf(el)).toContain('session.roster');
    expect(textOf(el)).toContain('session.notComing');
    clickButton(el, 'session.markAbsent');
    clickButton(el, 'session.removeAbsence');
    clickButton(el, 'spots.managerRelease');
    expect(mark).toHaveBeenCalled();
    expect(remove).toHaveBeenCalled();
    expect(release).toHaveBeenCalled();
  });

  it('offers to fill the role still short, in its column', () => {
    const { el, fixture, component } = render(sessionDetail());
    expect(el.querySelector('[data-testid=cover-row]')).toBeNull();
    fixture.componentRef.setInput('missing', { role: 'follower', count: 2 });
    fixture.detectChanges();
    const cover = vi.fn();
    component.cover.subscribe(cover);
    const rows = el.querySelectorAll<HTMLElement>('[data-testid=cover-row]');
    expect(rows).toHaveLength(1);
    expect(textOf(rows[0])).toContain('spots.hand.missing.follower.other');
    clickButton(el, 'spots.hand.open');
    expect(cover).toHaveBeenCalledTimes(1);
  });

  it('lists the visitors with their note, and passes on adding and removing them', () => {
    const { el, component } = render(
      sessionDetail({ students: [], covering: [], visitors: [visitor({ note: 'From Lisbon' })] }),
    );
    const add = vi.fn();
    const remove = vi.fn();
    component.addVisitor.subscribe(add);
    component.removeVisitor.subscribe(remove);
    const row = el.querySelector<HTMLElement>('[data-testid=visitor]')!;
    expect(textOf(row)).toContain('Inês Duarte');
    expect(textOf(row)).toContain('visitors.badge');
    expect(textOf(row)).toContain('From Lisbon');
    clickButton(row, 'visitors.remove');
    clickButton(el, 'visitors.add');
    expect(remove).toHaveBeenCalledWith(expect.objectContaining({ id: 80 }));
    expect(add).toHaveBeenCalledTimes(1);
  });

  it('keeps visitors apart in the figure of a class without roles', () => {
    const solo = sessionDetail({ covering: [], visitors: [visitor()] });
    solo.class = { ...solo.class, discipline: { ...solo.class.discipline, partnered: false } };
    const { el } = render(solo);
    const coming = solo.students.filter((st) => !st.absence).length;
    expect(textOf(el.querySelector('[hlmBadge]')!)).toMatch(new RegExp(`^${coming} ?\\+1$`));
  });

  it('tells a teacher that their own note cannot be taken back once the class starts', () => {
    const away = sessionDetail().students.find((st) => st.absence)!;
    const own = { ...away, absence: { ...away.absence!, mine: true, no_show: false } };
    const said = (starts_at: string) => {
      TestBed.resetTestingModule();
      const { el, fixture } = render(sessionDetail({ students: [own], starts_at }));
      fixture.componentRef.setInput('teacher', true);
      fixture.componentRef.setInput('held', starts_at.startsWith('2020'));
      fixture.detectChanges();
      return el.querySelector<HTMLElement>('[data-testid=too-late]');
    };
    expect(said('2999-01-05T18:00:00Z')).toBeNull();
    expect(textOf(said('2020-01-07T18:00:00Z')!)).toContain('teacher.tooLate');
  });

  it('shows a manager what each visitor pays, and who has no price', () => {
    const visitors = [
      visitor({ price: 9 }),
      visitor({ id: 81, name: 'Rui' }),
      visitor({ id: 82, name: 'Ana', price: 0 }),
    ];
    const { el, fixture, component } = render(sessionDetail({ visitors }));
    const change = vi.fn();
    component.priceVisitor.subscribe(change);
    const prices = () =>
      [...el.querySelectorAll<HTMLButtonElement>('[data-testid=visitor-price]')].map(textOf);
    expect(prices()).toEqual([
      expect.stringContaining('9'),
      expect.stringContaining('12'),
      expect.stringContaining('0'),
    ]);
    el.querySelector<HTMLButtonElement>('[data-testid=visitor-price]')!.click();
    expect(change).toHaveBeenCalledWith(expect.objectContaining({ id: 80 }));
    fixture.componentRef.setInput('session', sessionDetail({ visitors, visit_price: null }));
    fixture.detectChanges();
    expect(prices()[1]).toContain('visitors.noPrice');
    fixture.componentRef.setInput('teacher', true);
    fixture.detectChanges();
    expect(prices()).toEqual([]);
  });

  it('lets a teacher take back only the visitors they added, and nobody join a cancelled date', () => {
    const visitors = [visitor(), visitor({ id: 81, name: 'Rui', mine: true })];
    const { el, fixture } = render(sessionDetail({ visitors }));
    fixture.componentRef.setInput('teacher', true);
    fixture.detectChanges();
    const rows = [...el.querySelectorAll('[data-testid=visitor]')];
    expect(rows.map((r) => !!r.querySelector('button'))).toEqual([false, true]);
    fixture.componentRef.setInput('session', sessionDetail({ visitors, status: 'cancelled' }));
    fixture.detectChanges();
    expect(textOf(el)).not.toContain('visitors.add');
  });

  it('tells who the school added from who took an open spot', () => {
    const { el } = render(
      sessionDetail({ covering: [covering(), covering({ id: 51, user_id: 21, by_school: true })] }),
    );
    expect(textOf(el)).toContain('spots.coverBadge');
    expect(textOf(el)).toContain('spots.hand.badge');
  });

  it('speaks in the past once the date is held', () => {
    const { el } = render(sessionDetail(), true);
    expect(textOf(el)).toContain('session.came');
    expect(textOf(el)).toContain('session.didNotCome');
    expect(textOf(el)).toContain('session.markNoShow');
  });

  it('names the students on a pause apart, quietly', () => {
    const { el } = render(sessionDetail({ paused: [{ user_id: 9, name: 'Eva' }] }));
    const paused = el.querySelector<HTMLElement>('[data-testid=paused]')!;
    expect(textOf(paused)).toContain('pauses.listTitle');
    expect(paused.querySelector('a')!.textContent).toContain('Eva');
    TestBed.resetTestingModule();
    expect(render(sessionDetail()).el.querySelector('[data-testid=paused]')).toBeNull();
  });

  it('says when nobody is enrolled', () => {
    const { el } = render(sessionDetail({ students: [], covering: [] }));
    expect(textOf(el)).toContain('session.noStudents');
  });

  it('says who dances with whom, and whose partner is missing', () => {
    const students = [
      rosterStudent({ partner: { user_id: 31, name: 'Ana', coming: true } }),
      rosterStudent({ user_id: 32, partner: { user_id: 33, name: 'Eva', coming: false } }),
    ];
    const lines = (held: boolean) =>
      [
        ...render(sessionDetail({ students }), held).el.querySelectorAll<HTMLElement>(
          'app-partner-line',
        ),
      ].map((l) => textOf(l).trim());
    expect(lines(false)).toEqual(['partners.with', 'partners.notComing']);
    TestBed.resetTestingModule();
    expect(lines(true)).toEqual(['partners.with', 'partners.didNotCome']);
  });

  it('does not say that a partner on a pause failed to come', () => {
    const { el } = render(
      sessionDetail({
        students: [rosterStudent({ partner: { user_id: 9, name: 'Eva', coming: false } })],
        paused: [{ user_id: 9, name: 'Eva' }],
      }),
      true,
    );
    expect(textOf(el.querySelector<HTMLElement>('app-partner-line')!).trim()).toBe(
      'partners.paused',
    );
  });

  it('says who each button is about', () => {
    const named = (held: boolean, teacher: boolean) => {
      TestBed.resetTestingModule();
      const { el, fixture } = render(sessionDetail(), held);
      fixture.componentRef.setInput('teacher', teacher);
      fixture.detectChanges();
      return [...el.querySelectorAll('button[aria-label]')].map((b) =>
        b.getAttribute('aria-label')!.split(': '),
      );
    };
    const manager = named(false, false);
    expect(manager.map(([action]) => action)).toEqual(
      expect.arrayContaining([
        'session.markAbsent',
        'spots.managerRelease',
        'session.removeAbsence',
      ]),
    );
    const teacher = named(true, true);
    expect(teacher.map(([action]) => action)).toEqual(
      expect.arrayContaining(['session.markNoShow']),
    );
    // The notice is the student's: no button that does nothing.
    expect(teacher.map(([action]) => action)).not.toContain('session.undoNoShow');
    for (const [, name] of [...manager, ...teacher]) expect(name).toBeTruthy();
  });

  it('says who was expected at a cancelled date, not who is coming', () => {
    const students = [
      rosterStudent({ partner: { user_id: 31, name: 'Ana', coming: true } }),
      rosterStudent({
        user_id: 32,
        absence: { id: 7, late: false, noticed_at: '2026-12-01T10:00:00Z' },
      }),
    ];
    const solo = sessionDetail().class;
    const { el } = render(
      sessionDetail({
        status: 'cancelled',
        students,
        class: { ...solo, discipline: { ...solo.discipline, partnered: false } },
      }),
    );
    const text = textOf(el);
    expect(text).toContain('session.expected');
    expect(text).toContain('session.hadTold');
    for (const gone of [
      'session.coming',
      'session.roster',
      'session.absentInTime',
      'partners.with',
    ])
      expect(text).not.toContain(gone);
  });
});
