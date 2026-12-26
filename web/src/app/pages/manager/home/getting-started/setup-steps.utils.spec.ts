import { DashboardSetup } from '../../../../core/school.model';
import { setupState } from './setup-steps.utils';

describe('setupState', () => {
  const done: DashboardSetup = {
    disciplines: true,
    rooms: true,
    term: true,
    classes: true,
    email: true,
    contact: true,
    scheduled_task: true,
    students: true,
    invitations: true,
    example_removed: null,
  };

  it('is to do while a step the school needs is left', () => {
    expect(setupState({ ...done, email: false })).toBe('todo');
  });

  it('is ready when only optional steps are left', () => {
    expect(setupState(done)).toBe('ready');
    expect(
      setupState({ ...done, scheduled_task: false, contact: false, example_removed: false }),
    ).toBe('ready');
  });

  it('is nothing before the steps are known', () => {
    expect(setupState(null)).toBeNull();
    expect(setupState(undefined)).toBeNull();
  });
});
