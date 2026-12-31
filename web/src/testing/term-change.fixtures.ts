/** Test data for the guide from one term to the next. */
import { RenewingStudent, TermChange } from '../app/core/school.model';
import { classSummary, term } from './fixtures';

export function renewing(over: Partial<RenewingStudent> = {}): RenewingStudent {
  return {
    id: 20,
    name: 'Eva Ruiz',
    email: `${(over.name ?? 'Eva').split(' ')[0].toLowerCase()}@example.com`,
    phone: null,
    going_on: null,
    enrolled: false,
    reminded_at: null,
    classes: [
      { class: classSummary(), role: 'leader', runs: true, enrolled: false, added_later: false },
    ],
    ...over,
  };
}

export function termChange(over: Partial<TermChange> = {}): TermChange {
  return {
    term: term(),
    next: term({ id: 8, name: 'Winter', starts_on: '2027-01-01', ends_on: '2027-03-31' }),
    mail_configured: true,
    students: [renewing()],
    ...over,
  };
}
