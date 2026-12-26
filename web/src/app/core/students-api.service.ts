import { Injectable, inject } from '@angular/core';
import { ManagerHttpService } from './manager-http.service';
import { MyLevels } from './models/levels.model';
import {
  AbsenceList,
  Student,
  StudentList,
  ImportResult,
  ImportRow,
  RecoveryInput,
  RecoverySummary,
} from './school.model';

/** Students, with their absences, recoveries and levels, for managers. */
@Injectable({ providedIn: 'root' })
export class StudentsApiService {
  private readonly http = inject(ManagerHttpService);

  /** Every student with their classes, disciplines and absences in a term (the current one by default). */
  students = (search = '', termId?: number) =>
    this.http.get<StudentList>('students', {
      search,
      ...(termId ? { term_id: String(termId) } : {}),
    });
  student = (id: number) => this.http.get<{ data: Student }>(`students/${id}`);
  createStudent = (s: Partial<Student> & { invite?: boolean }) =>
    this.http.post<{ data: Student; invitation_sent: boolean | null }>('students', s);
  updateStudent = (id: number, s: Partial<Student>) =>
    this.http.put<{ data: Student }>(`students/${id}`, s);
  inviteStudent = (id: number) =>
    this.http.post<{ invitation_sent: boolean }>(`students/${id}/invite`, {});
  /** Creates students from spreadsheet rows; invitations are sent afterwards with inviteStudents. */
  importStudents = (rows: ImportRow[], locale: string | null) =>
    this.http.post<ImportResult>('students/import', { rows, locale });
  /** Which rows an import would skip, by the server's own rules; creates nobody. */
  checkImport = (rows: ImportRow[]) =>
    this.http.post<Pick<ImportResult, 'skipped'>>('students/import/check', { rows });
  /** Invites up to 20 students at once. */
  inviteStudents = (ids: number[]) =>
    this.http.post<{ sent: number; failed: number }>('students/invitations', { ids });
  studentAbsences = (id: number) => this.http.get<AbsenceList>(`students/${id}/absences`);
  /** Their level in each dance style, role by role, as they see it in "My levels". */
  studentLevels = (id: number) => this.http.get<MyLevels>(`students/${id}/levels`);
  useRecovery = (studentId: number, input: RecoveryInput) =>
    this.http.post<RecoverySummary>(`students/${studentId}/recoveries`, input);
  undoRecovery = (id: number) => this.http.delete<RecoverySummary>(`recoveries/${id}`);
}
