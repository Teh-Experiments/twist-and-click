import { itCalls } from '../../testing/api-calls';
import { EnrolmentsApiService } from './enrolments-api.service';

describe('EnrolmentsApiService', () => {
  itCalls(EnrolmentsApiService, [
    [
      'move',
      (a) => a.move(40, { dance_class_id: 11, role: 'both', later_terms: true, notify: true }),
      'POST',
      'manager/enrolments/40/move',
      { dance_class_id: 11, role: 'both', later_terms: true, notify: true },
    ],
    ['termOverview', (a) => a.termOverview(7), 'GET', 'manager/terms/7/enrolments'],
    ['roster', (a) => a.roster(10, 7), 'GET', 'manager/classes/10/enrolments?term_id=7'],
    [
      'enrol',
      (a) => a.enrol({ user_id: 20, dance_class_id: 10, term_id: 7, role: 'leader' }),
      'POST',
      'manager/enrolments',
      { user_id: 20, dance_class_id: 10, term_id: 7, role: 'leader' },
    ],
    [
      'changeRole',
      (a) => a.changeRole(40, 'follower'),
      'PUT',
      'manager/enrolments/40',
      { role: 'follower' },
    ],
    ['unenrol', (a) => a.unenrol(40), 'DELETE', 'manager/enrolments/40'],
    [
      'unenrol both',
      (a) => a.unenrol(40, { withPartner: true }),
      'DELETE',
      'manager/enrolments/40?with_partner=1',
    ],
    [
      'unenrol both, sure',
      (a) => a.unenrol(40, { withPartner: true, confirm: true }),
      'DELETE',
      'manager/enrolments/40?with_partner=1&confirm=1',
    ],
    [
      'changeDates',
      (a) => a.changeDates(40, { starts_on: '2026-09-08', ends_on: null }),
      'PUT',
      'manager/enrolments/40',
      { starts_on: '2026-09-08', ends_on: null },
    ],
  ]);
});
