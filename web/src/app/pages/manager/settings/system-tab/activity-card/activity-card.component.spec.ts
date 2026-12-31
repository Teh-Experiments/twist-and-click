import { TestBed } from '@angular/core/testing';
import { ActivityEvent } from '../../../../../core/school.model';
import { SystemApiService } from '../../../../../core/system-api.service';
import { SessionService } from '../../../../../core/session.service';
import {
  clickButton,
  mockNotify,
  mockService,
  provideTestApp,
  settle,
  textOf,
  StandIns,
} from '../../../../../../testing/providers';
import { ActivityCardComponent } from './activity-card.component';

function event(id: number, over: Partial<ActivityEvent> = {}): ActivityEvent {
  return {
    id,
    at: '2026-12-20T09:30:00Z',
    action: 'login',
    user: 'Marta',
    detail: null,
    ip: '203.0.113.7',
    ...over,
  };
}

describe('ActivityCardComponent', () => {
  async function render(activity: StandIns<SystemApiService>['activity']) {
    const api = mockService(SystemApiService, { activity });
    const notify = mockNotify();
    TestBed.configureTestingModule({
      imports: [ActivityCardComponent],
      providers: [provideTestApp(), api.provider, notify.provider],
    });
    TestBed.inject(SessionService).school.set({ timezone: 'Europe/Madrid' } as never);
    const fixture = TestBed.createComponent(ActivityCardComponent);
    fixture.detectChanges();
    await settle(fixture);
    return { fixture, el: fixture.nativeElement as HTMLElement, notify: notify.mock };
  }

  it('says in words that a login was with a code', async () => {
    const { el } = await render([event(1, { detail: 'two_factor' })]);
    expect(textOf(el)).toContain('settings.activity.withTwoFactor');
    expect(textOf(el)).not.toContain('two_factor');
  });

  it('says whose kind of data was deleted, never whose, and what the app did by itself', async () => {
    const { el } = await render([
      event(3, { action: 'personal_data_deleted', detail: 'teacher' }),
      event(2, { action: 'former_students_deleted', user: null, ip: null, detail: '4' }),
      event(1, { action: 'personal_data_deleted', detail: null }),
    ]);
    const rows = [...el.querySelectorAll('li')].map((li) => textOf(li));
    expect(rows[0]).toContain('settings.activity.action.personal_data_deleted');
    expect(rows[0]).toContain('(settings.activity.erased.teacher)');
    // Nobody pressed a button: the school's rule did it.
    expect(rows[1]).toContain('settings.activity.app');
    expect(rows[1]).not.toContain('settings.activity.someone');
    expect(rows[1]).toContain('(4)');
    expect(rows[2]).not.toContain('settings.activity.erased');
  });

  it('lists who did what, when (school time) and from where, with the worrying ones in red', async () => {
    const { el } = await render([
      event(3, { action: 'too_many_reads' }),
      event(2, { action: 'backup_downloaded', detail: 'backup-1.jsonl.gz' }),
      event(1, { user: null, ip: null }),
    ]);
    const rows = el.querySelectorAll('li');
    expect(rows).toHaveLength(3);
    expect(rows[0].querySelector('.text-destructive')).not.toBeNull();
    expect(textOf(rows[1])).toContain('Marta · settings.activity.action.backup_downloaded');
    expect(textOf(rows[1])).toContain('(backup-1.jsonl.gz)');
    expect(textOf(rows[1])).toContain('203.0.113.7');
    expect(textOf(rows[1])).toContain('10:30');
    expect(rows[1].querySelector('.text-destructive')).not.toBeNull();
    expect(textOf(rows[2])).toContain('settings.activity.someone');
    expect(rows[2].querySelector('.text-destructive')).toBeNull();
  });

  it('shows the first ten, and the rest on request', async () => {
    const { fixture, el } = await render(Array.from({ length: 14 }, (_, i) => event(i + 1)));
    expect(el.querySelectorAll('li')).toHaveLength(10);
    clickButton(el, 'common.showAll');
    fixture.detectChanges();
    expect(el.querySelectorAll('li')).toHaveLength(14);
    clickButton(el, 'common.showFewer');
    fixture.detectChanges();
    expect(el.querySelectorAll('li')).toHaveLength(10);
  });

  it('says when there is nothing yet, and reports a failure', async () => {
    const { el } = await render([]);
    expect(textOf(el)).toContain('settings.activity.none');
    TestBed.resetTestingModule();
    const failed = await render(vi.fn().mockRejectedValue(new Error('x')));
    expect(textOf(failed.el)).toContain('common.loadFailed');
  });
});
