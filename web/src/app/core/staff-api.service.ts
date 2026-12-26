import { Injectable, inject } from '@angular/core';
import { ManagerHttpService } from './manager-http.service';
import { Manager, Teacher, TeacherInput, TeacherList } from './school.model';

/** The accounts of managers and teachers. */
@Injectable({ providedIn: 'root' })
export class StaffApiService {
  private readonly http = inject(ManagerHttpService);

  managers = () => this.http.get<{ data: Manager[] }>('managers');
  createManager = (m: { name: string; email: string; current_password: string }) =>
    this.http.post<{ data: Manager; invitation_sent: boolean }>('managers', m);
  updateManager = (id: number, m: Partial<Pick<Manager, 'name' | 'active'>>) =>
    this.http.put<{ data: Manager }>(`managers/${id}`, m);
  inviteManager = (id: number) =>
    this.http.post<{ invitation_sent: boolean }>(`managers/${id}/invite`, {});
  teachers = () => this.http.get<TeacherList>('teachers');
  createTeacher = (t: TeacherInput) =>
    this.http.post<{ data: Teacher; invitation_sent: boolean | null }>('teachers', t);
  updateTeacher = (id: number, t: Partial<TeacherInput & { active: boolean }>) =>
    this.http.put<{ data: Teacher }>(`teachers/${id}`, t);
  inviteTeacher = (id: number) =>
    this.http.post<{ invitation_sent: boolean }>(`teachers/${id}/invite`, {});
}
