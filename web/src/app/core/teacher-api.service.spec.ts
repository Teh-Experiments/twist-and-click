import { TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';
import { provideTestApp } from '../../testing/providers';
import { TeacherApiService } from './teacher-api.service';

describe('TeacherApiService', () => {
  it('calls the teacher endpoints', async () => {
    TestBed.configureTestingModule({ providers: [provideTestApp()] });
    const api = TestBed.inject(TeacherApiService);
    const http = TestBed.inject(HttpTestingController);

    const sessions = api.sessions('2026-12-21', '2026-12-27');
    http.expectOne('api/teacher/sessions?from=2026-12-21&to=2026-12-27').flush({ data: [] });
    expect((await sessions).data).toEqual([]);

    const one = api.session(5);
    http.expectOne('api/teacher/sessions/5').flush({ data: { id: 5 } });
    expect((await one).data.id).toBe(5);

    const mark = api.markNoShow(5, 30);
    const req = http.expectOne('api/teacher/sessions/5/no-shows');
    expect(req.request.body).toEqual({ user_id: 30 });
    req.flush({});
    await mark;

    const undo = api.removeNoShow(71);
    const del = http.expectOne('api/teacher/absences/71');
    expect(del.request.method).toBe('DELETE');
    del.flush(null);
    await undo;
    const sure = api.removeNoShow(71, true);
    http.expectOne('api/teacher/absences/71?confirm=1').flush(null);
    await sure;

    const notice = api.recordNotice(5, 30);
    const told = http.expectOne('api/teacher/sessions/5/absences');
    expect(told.request.body).toEqual({ user_id: 30 });
    told.flush({});
    await notice;

    const cannot = api.cannotTeach(5, 'Fever');
    const away = http.expectOne('api/teacher/sessions/5/away');
    expect([away.request.method, away.request.body]).toEqual(['POST', { note: 'Fever' }]);
    away.flush({});
    await cannot;
    const can = api.canTeach(5);
    const back = http.expectOne('api/teacher/sessions/5/away');
    expect(back.request.method).toBe('DELETE');
    back.flush(null);
    await can;

    const added = api.addVisitor(5, { name: 'Rui', note: null });
    const visit = http.expectOne('api/teacher/sessions/5/visitors');
    expect([visit.request.method, visit.request.body]).toEqual([
      'POST',
      { name: 'Rui', note: null },
    ]);
    visit.flush({ data: { id: 80 } });
    expect((await added).data.id).toBe(80);
    const removed = api.removeVisitor(80);
    const gone = http.expectOne('api/teacher/visitors/80');
    expect(gone.request.method).toBe('DELETE');
    gone.flush(null);
    await removed;

    const link = api.calendarLink();
    http.expectOne('api/teacher/calendar-link').flush({ url: 'x.ics' });
    expect((await link).url).toBe('x.ics');
    const reset = api.resetCalendarLink();
    const post = http.expectOne('api/teacher/calendar-link/reset');
    expect(post.request.method).toBe('POST');
    post.flush({ url: 'y.ics' });
    expect((await reset).url).toBe('y.ics');
    http.verify();
  });
});
