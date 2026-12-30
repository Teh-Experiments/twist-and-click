import { Injectable, inject } from '@angular/core';
import { ApiHttpService } from './api-http.service';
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
  private readonly http = inject(ApiHttpService);

  /** Every student with their classes, disciplines and absences in a term (the current one by default). */
  list = (search = '', termId?: number) =>
    this.http.get<StudentList>('manager/students', { search, term_id: termId });
  get = (id: number) => this.http.get<{ data: Student }>(`manager/students/${id}`);
  create = (s: Partial<Student> & { invite?: boolean }) =>
    this.http.post<{ data: Student; invitation_sent: boolean | null }>('manager/students', s);
  update = (id: number, s: Partial<Student>) =>
    this.http.put<{ data: Student }>(`manager/students/${id}`, s);
  invite = (id: number) =>
    this.http.post<{ invitation_sent: boolean }>(`manager/students/${id}/invite`);
  /** Creates students from spreadsheet rows; invitations are sent afterwards with inviteMany. */
  import = (rows: ImportRow[], locale: string | null) =>
    this.http.post<ImportResult>('manager/students/import', { rows, locale });
  /** Which rows an import would skip, by the server's own rules; creates nobody. */
  checkImport = (rows: ImportRow[]) =>
    this.http.post<Pick<ImportResult, 'skipped'>>('manager/students/import/check', { rows });
  /** Invites up to 20 students at once. */
  inviteMany = (ids: number[]) =>
    this.http.post<{ sent: number }>('manager/students/invitations', { ids });
  absences = (id: number) => this.http.get<AbsenceList>(`manager/students/${id}/absences`);
  /** Their level in each dance style, role by role, as they see it in "My levels". */
  levels = (id: number) => this.http.get<MyLevels>(`manager/students/${id}/levels`);
  useRecovery = (studentId: number, input: RecoveryInput) =>
    this.http.post<RecoverySummary>(`manager/students/${studentId}/recoveries`, input);
  undoRecovery = (id: number) => this.http.delete<RecoverySummary>(`manager/recoveries/${id}`);
}
