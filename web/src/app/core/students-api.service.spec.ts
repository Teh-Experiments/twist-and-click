import { itCalls } from '../../testing/api-calls';
import { StudentsApiService } from './students-api.service';

describe('StudentsApiService', () => {
  itCalls(StudentsApiService, [
    ['studentAbsences', (a) => a.studentAbsences(20), 'GET', 'students/20/absences'],
    ['studentLevels', (a) => a.studentLevels(20), 'GET', 'students/20/levels'],
    [
      'useRecovery',
      (a) => a.useRecovery(20, { used_on: '2026-12-01' }),
      'POST',
      'students/20/recoveries',
    ],
    ['undoRecovery', (a) => a.undoRecovery(4), 'DELETE', 'recoveries/4'],
    ['students', (a) => a.students(), 'GET', 'students?search='],
    ['students found', (a) => a.students('eva'), 'GET', 'students?search=eva'],
    ['students in a term', (a) => a.students('', 8), 'GET', 'students?search=&term_id=8'],
    ['student', (a) => a.student(20), 'GET', 'students/20'],
    ['createStudent', (a) => a.createStudent({ name: 'Eva' }), 'POST', 'students', { name: 'Eva' }],
    [
      'updateStudent',
      (a) => a.updateStudent(20, { name: 'Eva' }),
      'PUT',
      'students/20',
      { name: 'Eva' },
    ],
    ['inviteStudent', (a) => a.inviteStudent(20), 'POST', 'students/20/invite', {}],
    [
      'importStudents',
      (a) => a.importStudents([{ name: 'Eva', email: 'eva@example.com', phone: null }], 'es'),
      'POST',
      'students/import',
      { rows: [{ name: 'Eva', email: 'eva@example.com', phone: null }], locale: 'es' },
    ],
    [
      'checkImport',
      (a) => a.checkImport([{ name: 'Eva', email: 'eva@example.com', phone: null }]),
      'POST',
      'students/import/check',
      { rows: [{ name: 'Eva', email: 'eva@example.com', phone: null }] },
    ],
    [
      'inviteStudents',
      (a) => a.inviteStudents([1, 2]),
      'POST',
      'students/invitations',
      { ids: [1, 2] },
    ],
  ]);
});
