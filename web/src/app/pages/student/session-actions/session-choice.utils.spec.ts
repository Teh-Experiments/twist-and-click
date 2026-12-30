import { inHours, studentSession } from '../../../../testing/fixtures';
import { choiceFor, deadlineSoon, keptBecause } from './session-choice.utils';

describe('choiceFor', () => {
  const now = Date.now();
  const absence = { id: 1, late: false };
  const choice = (over: Parameters<typeof studentSession>[0]) =>
    choiceFor(studentSession({ deadline: inHours(2), starts_at: inHours(6), ...over }), now);

  it('says the one thing that can be done about a date', () => {
    expect(choice({ can_report: true })).toBe('report');
    expect(choice({ my_spot: { id: 1, role: 'leader' }, can_report: false })).toBe('release');
    expect(choice({ absence, can_withdraw: true })).toBe('withdraw');
    expect(choice({ can_report: false, limit_reached: true })).toBe('limit');
    expect(choice({ can_report: false })).toBeNull();
  });

  it('keeps a notice the API says is kept, or whose deadline passed with the page open', () => {
    const recovery = { ...absence, kept_because: 'recovery' as const };
    expect(choice({ absence: recovery, can_withdraw: false })).toBe('kept');
    expect(keptBecause(studentSession({ absence: recovery }))).toBe('absences.kept.recovery');

    const late = { absence, can_withdraw: true, deadline: inHours(-0.1) };
    expect(choice(late)).toBe('kept');
    expect(keptBecause(studentSession(late))).toBe('absences.kept.deadline');
  });

  it('has nothing for a date that is cancelled, on a pause or going on', () => {
    expect(choice({ status: 'cancelled' })).toBeNull();
    expect(choice({ paused: true })).toBeNull();
    for (const over of [
      { can_report: true },
      { can_report: false, limit_reached: true },
      { my_spot: { id: 1, role: 'leader' as const } },
      { absence, can_withdraw: true },
    ])
      expect(choice({ ...over, starts_at: inHours(-0.2) })).toBeNull();
  });
});

describe('deadlineSoon', () => {
  it('warns when less than two days are left to give notice', () => {
    expect(deadlineSoon({ deadline: inHours(30) }, Date.now())).toBe(true);
    expect(deadlineSoon({ deadline: inHours(72) }, Date.now())).toBe(false);
  });
});
