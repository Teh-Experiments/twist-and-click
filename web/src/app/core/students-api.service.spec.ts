import { itCalls } from '../../testing/api-calls';
import { StudentsApiService } from './students-api.service';

describe('StudentsApiService', () => {
  itCalls(StudentsApiService, [
    ['absences', (a) => a.absences(20), 'GET', 'manager/students/20/absences'],
    ['levels', (a) => a.levels(20), 'GET', 'manager/students/20/levels'],
    [
      'useRecovery',
      (a) => a.useRecovery(20, { used_on: '2026-12-01' }),
      'POST',
      'manager/students/20/recoveries',
    ],
    ['undoRecovery', (a) => a.undoRecovery(4), 'DELETE', 'manager/recoveries/4'],
    ['list', (a) => a.list(), 'GET', 'manager/students?search='],
    ['students found', (a) => a.list('eva'), 'GET', 'manager/students?search=eva'],
    ['students in a term', (a) => a.list('', 8), 'GET', 'manager/students?search=&term_id=8'],
    ['get', (a) => a.get(20), 'GET', 'manager/students/20'],
    ['create', (a) => a.create({ name: 'Eva' }), 'POST', 'manager/students', { name: 'Eva' }],
    ['update', (a) => a.update(20, { name: 'Eva' }), 'PUT', 'manager/students/20', { name: 'Eva' }],
    ['invite', (a) => a.invite(20), 'POST', 'manager/students/20/invite', {}],
    [
      'import',
      (a) => a.import([{ name: 'Eva', email: 'eva@example.com', phone: null }], 'es'),
      'POST',
      'manager/students/import',
      { rows: [{ name: 'Eva', email: 'eva@example.com', phone: null }], locale: 'es' },
    ],
    [
      'checkImport',
      (a) => a.checkImport([{ name: 'Eva', email: 'eva@example.com', phone: null }]),
      'POST',
      'manager/students/import/check',
      { rows: [{ name: 'Eva', email: 'eva@example.com', phone: null }] },
    ],
    [
      'inviteMany',
      (a) => a.inviteMany([1, 2]),
      'POST',
      'manager/students/invitations',
      { ids: [1, 2] },
    ],
  ]);
});
