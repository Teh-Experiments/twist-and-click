import { TestBed } from '@angular/core/testing';
import { NavigationEnd, Router } from '@angular/router';
import { Subject } from 'rxjs';
import { provideTestApp } from '../../testing/providers';
import { PreviousPageService } from './previous-page.service';

describe('PreviousPageService', () => {
  function setup() {
    TestBed.configureTestingModule({ providers: [provideTestApp()] });
    const events = new Subject<unknown>();
    vi.spyOn(TestBed.inject(Router), 'events', 'get').mockReturnValue(events as never);
    const service = TestBed.inject(PreviousPageService);
    service.start();
    const visit = (url: string) => events.next(new NavigationEnd(1, url, url));
    return { service, visit };
  }

  it('gives a back link the filters the page before had', () => {
    const { service, visit } = setup();
    expect(service.queryFor('/manager/students')).toBeNull();
    visit('/manager/students');
    visit('/manager/students?term=6&q=eva');
    visit('/manager/students/3');
    // Another tab of the same page is not another page.
    visit('/manager/students/3?tab=stats');
    expect(service.queryFor('/manager/students')).toEqual({ term: '6', q: 'eva' });
    expect(service.queryFor('/manager/calendar')).toBeNull();
  });

  it('still knows the list after a look at another page', () => {
    const { service, visit } = setup();
    visit('/manager/students?filter=enrolled');
    visit('/manager/students/3');
    visit('/manager/stats/classes/5');
    expect(service.queryFor('/manager/students')).toBeNull();
    visit('/manager/students/3?tab=stats');
    expect(service.queryFor('/manager/students')).toEqual({ filter: 'enrolled' });
  });

  it('goes by the last visit when the same page is opened again from the list', () => {
    const { service, visit } = setup();
    visit('/manager/stats');
    visit('/manager/students/3');
    visit('/manager/students');
    visit('/manager/students?q=eva');
    visit('/manager/students/3');
    expect(service.queryFor('/manager/students')).toEqual({ q: 'eva' });
    expect(service.queryFor('/manager/stats')).toEqual({});
  });

  it('adds nothing when they come from elsewhere', () => {
    const { service, visit } = setup();
    visit('/manager/students?term=6');
    visit('/manager');
    visit('/manager/students/3');
    expect(service.queryFor('/manager/students')).toBeNull();
  });
});
