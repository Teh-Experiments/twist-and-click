import { Injectable, inject } from '@angular/core';
import { ApiHttpService } from './api-http.service';
import { Manager, Teacher, TeacherInput, TeacherList } from './school.model';

/** The accounts of managers and teachers. */
@Injectable({ providedIn: 'root' })
export class StaffApiService {
  private readonly http = inject(ApiHttpService);

  managers = () => this.http.get<{ data: Manager[] }>('manager/managers');
  createManager = (m: { name: string; email: string; current_password: string }) =>
    this.http.post<{ data: Manager; invitation_sent: boolean }>('manager/managers', m);
  updateManager = (id: number, m: Partial<Pick<Manager, 'name' | 'active'>>) =>
    this.http.put<{ data: Manager }>(`manager/managers/${id}`, m);
  inviteManager = (id: number) =>
    this.http.post<{ invitation_sent: boolean }>(`manager/managers/${id}/invite`);
  teachers = () => this.http.get<TeacherList>('manager/teachers');
  createTeacher = (t: TeacherInput) =>
    this.http.post<{ data: Teacher; invitation_sent: boolean | null }>('manager/teachers', t);
  updateTeacher = (id: number, t: Partial<TeacherInput & { active: boolean }>) =>
    this.http.put<{ data: Teacher }>(`manager/teachers/${id}`, t);
  inviteTeacher = (id: number) =>
    this.http.post<{ invitation_sent: boolean }>(`manager/teachers/${id}/invite`);
}
