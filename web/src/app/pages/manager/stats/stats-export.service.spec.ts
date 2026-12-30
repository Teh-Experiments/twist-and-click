import { TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { LanguageService } from '../../../core/language.service';
import { classStatsDetail, studentStats, termStats } from '../../../../testing/fixtures';
import { StatsExportService } from './stats-export.service';

describe('StatsExportService', () => {
  let service: StatsExportService;
  let files: { name: string; blob: Blob }[];

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideTranslateService({ fallbackLang: 'es' })],
    });
    TestBed.inject(LanguageService).current.set('en');
    service = TestBed.inject(StatsExportService);
    files = [];
    let blob: Blob;
    Object.assign(URL, {
      createObjectURL: (b: Blob) => ((blob = b), 'blob:csv'),
      revokeObjectURL: () => {},
    });
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      files.push({ name: this.download, blob });
    });
  });

  afterEach(() => vi.restoreAllMocks());

  /** The rows of the last CSV offered, split back into cells. */
  const lastCsv = async () => {
    const { name, blob } = files.at(-1)!;
    const text = await blob.text();
    return {
      name,
      rows: text
        .replace('\uFEFF', '')
        .trim()
        .split('\r\n')
        .map((r) => r.split(',')),
    };
  };

  it("downloads a student's classes and spots", async () => {
    service.exportStudentClasses(studentStats());
    let csv = await lastCsv();
    expect(csv.name).toBe('student-classes-Eva-Ruiz-Autumn-2026.csv');
    expect(csv.rows[1]).toEqual([
      'Tue 19:00 · Lindy Hop Beginners',
      'roles.follower',
      '6',
      '2',
      '1',
      '1',
      '66.7',
    ]);
    expect(csv.rows[2][1]).toBe('');
    service.exportStudentSpots(studentStats({ term: null }));
    csv = await lastCsv();
    expect(csv.name).toBe('student-spots-Eva-Ruiz-stats-allTerms.csv');
    expect(csv.rows[1]).toEqual([
      '2026-12-03',
      '20:00',
      'Thu 20:00 · Lindy Hop Beginners',
      'roles.leader',
    ]);
  });

  it('downloads who came to cover spots in a class', async () => {
    service.exportClassCoverers(classStatsDetail());
    const { name, rows } = await lastCsv();
    expect(name).toContain('class-coverers-');
    expect(rows[1]).toEqual(['Ana Gil', '1', '0', '1']);
  });

  it('downloads attendance per class', async () => {
    service.exportClasses(termStats());
    const { name, rows } = await lastCsv();
    expect(name).toBe('attendance-Autumn-2026.csv');
    // The columns of the screen: class, held, absences, late, L, F, unbalanced, covered, attendance.
    expect(rows[1]).toEqual([
      'Tue 19:00 · Lindy Hop Beginners',
      '4',
      '4',
      '1',
      '4.5',
      '5',
      '1',
      '2',
      '90',
    ]);
    expect(rows[2].slice(-5)).toEqual(['', '', '', '', '']);
  });

  it('downloads student attendance, with the open spots taken', async () => {
    service.exportStudents(termStats());
    const csv = await lastCsv();
    expect(csv.name).toBe('student-attendance-Autumn-2026.csv');
    expect(csv.rows[0][5]).toBe('stats.spotsTaken');
    expect(csv.rows[1]).toEqual(['Eva Ruiz', '10', '3', '2', '1', '0', '70']);
  });

  it('downloads enrolments across terms', async () => {
    service.exportEnrolments(termStats());
    const { rows } = await lastCsv();
    expect(rows[0]).toEqual([
      'stats.class',
      'Summer',
      'Autumn',
      'stats.enrolledRole.leader (Autumn 2026)',
      'stats.enrolledRole.follower (Autumn 2026)',
      'stats.enrolledRole.both (Autumn 2026)',
    ]);
    expect(rows[1]).toEqual(['Tue 19:00 · Lindy Hop Beginners', '0', '10', '5', '4', '1']);
    expect(rows[2]).toEqual(['Tue 19:00 · Tango Beginners', '3', '6', '', '', '']);
  });

  it("downloads one class's sessions, with the balance only for partnered classes", async () => {
    service.exportClassSessions(classStatsDetail());
    let csv = await lastCsv();
    expect(csv.name).toBe('class-sessions-Lindy-Hop-Beginners-2-19-00-Autumn-2026.csv');
    expect(csv.rows[0]).toContain('stats.enrolledRole.leader');
    expect(csv.rows[1]).toEqual([
      '2026-12-01',
      '19:00',
      '4',
      // Without the one from an open spot, who has a column.
      '3',
      '1',
      '1',
      '0',
      '2',
      '1',
      '1',
      '1',
      '2',
      '0',
    ]);
    service.exportClassSessions(classStatsDetail({ partnered: false }));
    csv = await lastCsv();
    expect(csv.rows[0]).not.toContain('stats.enrolledRole.leader');
    expect(csv.rows[1]).toHaveLength(10);
  });

  it("downloads one class's students with their attendance", async () => {
    service.exportClassStudents(classStatsDetail());
    const { rows } = await lastCsv();
    expect(rows[1]).toEqual([
      'Eva Ruiz',
      'roles.follower',
      '2',
      '2',
      '1',
      '1',
      '0',
      '2026-11-15',
      '',
    ]);
    expect(rows[2]).toEqual([
      'Leo Paz',
      'roles.leader',
      '2',
      '0',
      '0',
      '0',
      '100',
      '',
      '2026-12-10',
    ]);
    expect(rows[3].slice(0, 2)).toEqual(['Noa Rey', '']);
  });
});
