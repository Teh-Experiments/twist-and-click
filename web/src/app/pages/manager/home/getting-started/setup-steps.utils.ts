import { DashboardSetup } from '../../../../core/school.model';

export type SetupStep = keyof DashboardSetup;

export interface StepLink {
  link: string;
  query?: Record<string, string>;
  /** The school works without it. */
  optional?: boolean;
}

/** Where each first step is done, in the order a new school does them. */
export const STEPS: Record<SetupStep, StepLink> = {
  disciplines: { link: '/manager/setup', query: { tab: 'disciplines' } },
  rooms: { link: '/manager/setup', query: { tab: 'rooms' } },
  term: { link: '/manager/setup', query: { tab: 'terms' } },
  classes: { link: '/manager/calendar' },
  email: { link: '/manager/settings', query: { section: 'email' } },
  contact: { link: '/manager/settings', query: { section: 'rules' }, optional: true },
  students: { link: '/manager/students' },
  invitations: { link: '/manager/students' },
  scheduled_task: { link: '/manager/settings', query: { section: 'system' }, optional: true },
  example_removed: { link: '/manager/settings', query: { section: 'system' }, optional: true },
};

export const SETUP_STEPS = Object.keys(STEPS) as SetupStep[];

/** 'todo' while a step the school needs is left, 'ready' once only optional ones can be. */
export function setupState(setup: DashboardSetup | null | undefined): 'todo' | 'ready' | null {
  if (!setup) return null;
  return SETUP_STEPS.some((k) => setup[k] === false && !STEPS[k].optional) ? 'todo' : 'ready';
}
