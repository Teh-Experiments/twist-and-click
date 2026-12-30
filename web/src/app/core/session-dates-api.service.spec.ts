import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { itCalls } from '../../testing/api-calls';
import { provideTestApp } from '../../testing/providers';
import { SessionDatesApiService } from './session-dates-api.service';

const TIMES = { starts_at: '20:15', duration_minutes: 60, room_id: 5, notify: true };

describe('SessionDatesApiService', () => {
  itCalls(SessionDatesApiService, [
    [
      'list',
      (a) => a.list('2026-12-01', '2026-12-07'),
      'GET',
      'manager/sessions?from=2026-12-01&to=2026-12-07',
    ],
    ['get', (a) => a.get(100), 'GET', 'manager/sessions/100'],
    [
      'recordAbsence',
      (a) => a.recordAbsence(100, 20),
      'POST',
      'manager/sessions/100/absences',
      { user_id: 20 },
    ],
    ['removeAbsence', (a) => a.removeAbsence(60), 'DELETE', 'manager/absences/60'],
    [
      'removeAbsence after a yes',
      (a) => a.removeAbsence(60, true),
      'DELETE',
      'manager/absences/60?confirm=1',
    ],
    [
      'addVisitor',
      (a) => a.addVisitor(100, { name: 'Rui', role: 'leader', note: null }),
      'POST',
      'manager/sessions/100/visitors',
      { name: 'Rui', role: 'leader', note: null },
    ],
    ['priceVisitor', (a) => a.priceVisitor(80, 9), 'PATCH', 'manager/visitors/80', { price: 9 }],
    ['removeVisitor', (a) => a.removeVisitor(80), 'DELETE', 'manager/visitors/80'],
    ['releaseSpot', (a) => a.releaseSpot(50), 'DELETE', 'manager/spots/50'],
    [
      'update',
      (a) => a.update(100, { status: 'cancelled' }),
      'PATCH',
      'manager/sessions/100',
      { status: 'cancelled' },
    ],
    ['changeTimes', (a) => a.changeTimes(100, TIMES), 'PUT', 'manager/sessions/100/times', TIMES],
    [
      'changeTeachers',
      (a) => a.changeTeachers(100, { teacher_ids: [41], teacher_name: null }),
      'PUT',
      'manager/sessions/100/teachers',
      { teacher_ids: [41], teacher_name: null },
    ],
    [
      'cover',
      (a) => a.cover(100, 7, true),
      'POST',
      'manager/sessions/100/cover',
      { user_id: 7, notify: true },
    ],
    [
      'settleTeacher',
      (a) => a.settleTeacher(3, true),
      'PUT',
      'manager/teacher-absences/3',
      { handled: true },
    ],
  ]);

  it('hands over who could fill a place', async () => {
    TestBed.configureTestingModule({ providers: [provideTestApp()] });
    const options = TestBed.inject(SessionDatesApiService).coverOptions(100);
    TestBed.inject(HttpTestingController)
      .expectOne('api/manager/sessions/100/cover')
      .flush({ data: { missing: null, students: [] } });
    expect((await options).missing).toBeNull();
  });

  it('hands over who could teach a date', async () => {
    TestBed.configureTestingModule({ providers: [provideTestApp()] });
    const teachers = TestBed.inject(SessionDatesApiService).teacherChoices(100);
    TestBed.inject(HttpTestingController)
      .expectOne('api/manager/sessions/100/teachers')
      .flush({ data: [] });
    expect(await teachers).toEqual([]);
  });
});
