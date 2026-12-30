import { DOCUMENT, LocationStrategy } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { NavigationError } from '@angular/router';
import { mockNotify, provideTestApp } from '../../testing/providers';
import { openMissingPage } from './missing-page.utils';

describe('openMissingPage', () => {
  function setup(online = true) {
    const assign = vi.fn();
    const window = {
      navigator: { onLine: online },
      location: { assign },
    };
    const notify = mockNotify();
    TestBed.configureTestingModule({ providers: [provideTestApp(), notify.provider] });
    // The router starts on the real page; only what this asks for is stood in.
    TestBed.inject(LocationStrategy);
    vi.spyOn(TestBed.inject(DOCUMENT), 'defaultView', 'get').mockReturnValue(window as never);
    const fail = (error: unknown, url = '/student/spots') =>
      TestBed.runInInjectionContext(() => openMissingPage(new NavigationError(1, url, error)));
    return { fail, assign, notify: notify.mock };
  }
  const gone = new TypeError('Failed to fetch dynamically imported module: /chunk-A.js');

  afterEach(() => {
    vi.restoreAllMocks();
    sessionStorage.clear();
  });

  it('opens the page anew when its code is gone, once', () => {
    const { fail, assign, notify } = setup();
    fail(gone);
    expect(assign).toHaveBeenCalledWith('/student/spots');
    fail(gone);
    expect(assign).toHaveBeenCalledTimes(1);
    expect(notify.error).toHaveBeenCalledWith(null, 'common.loadFailed');
    fail(gone, '/student/events');
    expect(assign).toHaveBeenLastCalledWith('/student/events');
  });

  it('only says so in a browser that keeps nothing, where it would never stop', () => {
    const { fail, assign, notify } = setup();
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('refused');
    });
    fail(gone);
    expect(assign).not.toHaveBeenCalled();
    expect(notify.error).toHaveBeenCalledWith(null, 'common.loadFailed');
  });

  it('only says so without a connection', () => {
    const { fail, assign, notify } = setup(false);
    fail(gone);
    expect(assign).not.toHaveBeenCalled();
    expect(notify.error).toHaveBeenCalled();
  });

  it('leaves other failures alone', () => {
    const { fail, assign, notify } = setup();
    fail(new Error('guard'));
    fail('text');
    expect(assign).not.toHaveBeenCalled();
    expect(notify.error).not.toHaveBeenCalled();
  });
});
