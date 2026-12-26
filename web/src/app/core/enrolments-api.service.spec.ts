import { itCalls } from '../../testing/api-calls';
import { EnrolmentsApiService } from './enrolments-api.service';

describe('EnrolmentsApiService', () => {
  itCalls(EnrolmentsApiService, [
    [
      'moveEnrolment',
      (a) =>
        a.moveEnrolment(40, { dance_class_id: 11, role: 'both', later_terms: true, notify: true }),
      'POST',
      'enrolments/40/move',
      { dance_class_id: 11, role: 'both', later_terms: true, notify: true },
    ],
    ['termOverview', (a) => a.termOverview(7), 'GET', 'terms/7/enrolments'],
    ['roster', (a) => a.roster(10, 7), 'GET', 'classes/10/enrolments?term_id=7'],
    [
      'enrol',
      (a) => a.enrol({ user_id: 20, dance_class_id: 10, term_id: 7, role: 'leader' }),
      'POST',
      'enrolments',
      { user_id: 20, dance_class_id: 10, term_id: 7, role: 'leader' },
    ],
    [
      'changeRole',
      (a) => a.changeRole(40, 'follower'),
      'PUT',
      'enrolments/40',
      { role: 'follower' },
    ],
    ['unenrol', (a) => a.unenrol(40), 'DELETE', 'enrolments/40'],
    [
      'unenrol both',
      (a) => a.unenrol(40, { withPartner: true }),
      'DELETE',
      'enrolments/40?with_partner=1',
    ],
    [
      'unenrol both, sure',
      (a) => a.unenrol(40, { withPartner: true, confirm: true }),
      'DELETE',
      'enrolments/40?with_partner=1&confirm=1',
    ],
    [
      'updateEnrolmentDates',
      (a) => a.updateEnrolmentDates(40, { starts_on: '2026-09-08', ends_on: null }),
      'PUT',
      'enrolments/40',
      { starts_on: '2026-09-08', ends_on: null },
    ],
  ]);
});
