import { TestBed } from '@angular/core/testing';
import { DashboardSetup } from '../../../../core/school.model';
import { provideTestApp, textOf } from '../../../../../testing/providers';
import { GettingStartedComponent } from './getting-started.component';

const fresh: DashboardSetup = {
  disciplines: true,
  rooms: true,
  term: false,
  classes: false,
  email: false,
  contact: false,
  scheduled_task: false,
  students: false,
  invitations: false,
  example_removed: null,
};

const needed: DashboardSetup = {
  ...fresh,
  term: true,
  classes: true,
  email: true,
  contact: true,
  students: true,
  invitations: true,
};

describe('GettingStartedComponent', () => {
  beforeEach(() => localStorage.clear());

  function render(setup: DashboardSetup) {
    TestBed.configureTestingModule({
      imports: [GettingStartedComponent],
      providers: [provideTestApp()],
    });
    const fixture = TestBed.createComponent(GettingStartedComponent);
    fixture.componentRef.setInput('setup', setup);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('ticks the steps done and links each one to where it is done', () => {
    const el = render(fresh);
    // The steps done are folded until asked for.
    expect(el.querySelector('[data-step="rooms"]')).toBeNull();
    const toggle = el.querySelector<HTMLButtonElement>('[data-testid="toggle-done"]')!;
    expect(textOf(toggle)).toContain('manager.setup.showDone');
    toggle.click();
    TestBed.tick();
    const steps = [...el.querySelectorAll<HTMLElement>('[data-step]')];
    expect(steps.map((s) => s.dataset['step'])).toEqual([
      'disciplines',
      'rooms',
      'term',
      'classes',
      'email',
      'contact',
      'students',
      'invitations',
      'scheduled_task',
    ]);
    expect(steps.filter((s) => s.dataset['done'] === 'true')).toHaveLength(2);
    expect(el.querySelector('[data-step="term"] a')!.getAttribute('href')).toBe(
      '/manager/setup?tab=terms',
    );
    expect(el.querySelector('[data-step="email"] a')!.getAttribute('href')).toBe(
      '/manager/settings?section=email',
    );
    expect(el.querySelector('[role="progressbar"]')!.getAttribute('aria-valuenow')).toBe('2');
    expect(textOf(el.querySelector('[data-step="scheduled_task"]')!)).toContain(
      'manager.setup.optional',
    );
    // A step that is done drops its hint.
    expect(textOf(el.querySelector('[data-step="rooms"]')!)).not.toContain('roomsHint');
    expect(textOf(el.querySelector('[data-step="term"]')!)).toContain('manager.setup.termHint');
  });

  it('shows the example school step only when it was loaded', () => {
    const el = render({ ...fresh, example_removed: false });
    expect(el.querySelector('[data-step="example_removed"]')).not.toBeNull();
  });

  it('says the school is ready in one line, which opens the steps and can be closed', () => {
    const el = render(needed);
    expect(textOf(el)).toContain('manager.setup.readyTitle');
    expect(textOf(el)).toContain('manager.setup.optionalLeft.one');
    expect(el.querySelector('[data-step]')).toBeNull();
    expect(el.querySelector('[role="progressbar"]')).toBeNull();
    el.querySelector<HTMLButtonElement>('[data-testid="toggle-steps"]')!.click();
    TestBed.tick();
    expect(el.querySelector('[data-step="scheduled_task"]')).not.toBeNull();
    el.querySelector<HTMLButtonElement>('[aria-label="manager.setup.close"]')!.click();
    TestBed.tick();
    expect(el.querySelector('[data-testid="getting-started"]')).toBeNull();

    TestBed.resetTestingModule();
    expect(render(needed).querySelector('section')).toBeNull();
  });

  it('with nothing left, tells only whoever saw steps to do on this device', () => {
    const all = { ...needed, scheduled_task: true };
    expect(render(all).querySelector('section')).toBeNull();
    TestBed.resetTestingModule();
    render(fresh);
    TestBed.resetTestingModule();
    const el = render(all);
    expect(textOf(el)).toContain('manager.setup.readyTitle');
    expect(textOf(el)).not.toContain('manager.setup.optionalLeft');
  });
});
