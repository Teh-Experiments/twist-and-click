import { TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { LanguageService } from '../../../../core/language.service';
import { classStatsDetail } from '../../../../../testing/fixtures';
import { ClassStatsService } from './class-stats.service';

describe('ClassStatsService', () => {
  let service: ClassStatsService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideTranslateService({ fallbackLang: 'es' })],
    });
    TestBed.inject(LanguageService).current.set('en');
    service = TestBed.inject(ClassStatsService);
  });

  it('shows each date with who came, the balance and the spots taken', () => {
    const d = classStatsDetail();
    const cells = (row: number) =>
      service.sessionColumns(d).map((c) => (c.text ?? c.value)(d.sessions[row]));
    expect(cells(0)).toEqual(['Tue, Dec 1', 3, 1, 0, '2 / 1 +1', 1]);
    expect(cells(1)[4]).toBe('2 / 1');
    const balance = service.sessionColumns(d)[4];
    expect(balance.value(d.sessions[0])).toBe(1);
    expect(balance.note!(d.sessions[0])!.key).toBe('stats.missing.follower');
    expect(balance.note!(d.sessions[1])).toBeNull();
    expect(service.sessionColumns({ ...d, partnered: false })).toHaveLength(4);
  });

  it('has a column of visitors only when a date had some, and leaves them out of who came', () => {
    const d = classStatsDetail();
    const labels = () => service.sessionColumns(d).map((c) => c.key);
    expect(labels()).not.toContain('visitors');
    d.sessions[0] = { ...d.sessions[0], coming: 6, visitors: 2 };
    expect(labels()).toContain('visitors');
    const row = Object.fromEntries(
      service.sessionColumns(d).map((c) => [c.key, c.value(d.sessions[0])]),
    );
    expect(row).toMatchObject({ coming: 3, spots: 1, visitors: 2 });
  });

  it('shows each student with their role, and when they joined or left', () => {
    const d = classStatsDetail();
    const [name, , role] = service.studentColumns(d);
    expect(role.value(d.students[0])).toBe('roles.follower');
    expect(role.value(d.students[2])).toBeNull();
    expect(name.detail!(d.students[0])).toContain('stats.joinedOn');
    expect(name.detail!(d.students[1])).toContain('stats.leftOn');
    expect(name.detail!(d.students[2])).toBeNull();
    expect(name.note!(d.students[1])!.key).toBe('setup.accountInactive');
    expect(name.note!(d.students[0])).toBeNull();
    // Nowhere to go once their data was deleted.
    expect(name.link!({ ...d.students[0], deleted: true })).toBeNull();
    const solo = service.studentColumns({ ...d, partnered: false });
    expect(solo.map((c) => c.key)).not.toContain('role');
  });

  it('shows who came from other classes', () => {
    const d = classStatsDetail();
    expect(service.covererColumns(d).map((c) => c.value(d.coverers[0]))).toEqual([
      'Ana Gil',
      1,
      0,
      1,
    ]);
  });
});
