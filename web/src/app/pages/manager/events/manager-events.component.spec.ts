import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { schoolEvent } from '../../../../testing/events.fixtures';
import {
  clickButton,
  mockNotify,
  mockService,
  provideTestApp,
  settle,
  textOf,
} from '../../../../testing/providers';
import { EventsApiService } from '../../../core/events-api.service';
import { ManagerEventsService } from '../../../core/manager-events.service';
import { SchoolEvent } from '../../../core/models/event.model';
import { ManagerEventsComponent } from './manager-events.component';

describe('ManagerEventsComponent', () => {
  async function render(events: SchoolEvent[] | Error) {
    const api = mockService(EventsApiService, {
      all: events instanceof Error ? vi.fn().mockRejectedValue(events) : { data: events },
    });
    const notify = mockNotify();
    TestBed.configureTestingModule({
      imports: [ManagerEventsComponent],
      providers: [provideTestApp(), api.provider, notify.provider],
    });
    const fixture = TestBed.createComponent(ManagerEventsComponent);
    fixture.detectChanges();
    await settle(fixture);
    return { fixture, el: fixture.nativeElement as HTMLElement, notify: notify.mock };
  }

  it('groups the events: coming up, to be announced, drafts, and past folded', async () => {
    const { el, fixture } = await render([
      schoolEvent({ id: 1, name: 'Social' }),
      schoolEvent({ id: 2, name: 'Garden', dates: [] }),
      schoolEvent({ id: 3, name: 'Workshop draft', state: 'draft' }),
      schoolEvent({ id: 4, name: 'Old party', past: true }),
    ]);
    const titles = [...el.querySelectorAll('h2')].map((h) => textOf(h).trim());
    expect(titles).toEqual(['events.upcoming', 'events.tbaTitle', 'events.drafts']);
    expect(textOf(el)).toContain('events.states.draft');
    expect(textOf(el)).not.toContain('Old party');
    clickButton(el, 'events.pastTitle');
    fixture.detectChanges();
    expect(textOf(el)).toContain('Old party');
    expect(el.querySelector('a[href="/manager/events/1"]')).not.toBeNull();
    expect(el.querySelector('a[href="/manager/events/new"]')).not.toBeNull();
  });

  it('comes back with the past events open', async () => {
    const { el, fixture } = await render([schoolEvent({ id: 4, name: 'Old party', past: true })]);
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    fixture.componentRef.setInput('past', '1');
    fixture.detectChanges();
    expect(textOf(el)).toContain('Old party');
    clickButton(el, 'events.pastTitle');
    expect(navigate).toHaveBeenCalledWith([], {
      queryParams: { past: null },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  });

  it('invites the manager to add the first event', async () => {
    const { el } = await render([]);
    expect(textOf(el)).toContain('events.managerNone');
  });

  it('shows the list another page already loaded at once', async () => {
    const api = mockService(EventsApiService, { all: { data: [schoolEvent({ name: 'Social' })] } });
    TestBed.configureTestingModule({
      imports: [ManagerEventsComponent],
      providers: [provideTestApp(), api.provider],
    });
    await TestBed.inject(ManagerEventsService).load();
    const fixture = TestBed.createComponent(ManagerEventsComponent);
    fixture.detectChanges();
    expect(textOf(fixture.nativeElement)).toContain('Social');
    await settle(fixture);
    expect(api.mock.all).toHaveBeenCalledTimes(1);
  });

  it('reports a failure to load', async () => {
    const { el } = await render(new Error('x'));
    expect(textOf(el)).toContain('common.loadFailed');
  });
});
