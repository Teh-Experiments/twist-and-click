import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { mockNotify, provideTestApp } from '../../testing/providers';
import { UnsavedService } from '../shared/unsaved/unsaved.service';
import { LogoutService } from './logout.service';
import { PushService } from './push.service';
import { SessionService } from './session.service';

describe('LogoutService', () => {
  function setup(logout: Promise<void>) {
    const notify = mockNotify();
    TestBed.configureTestingModule({ providers: [provideTestApp(), notify.provider] });
    const out = vi.spyOn(TestBed.inject(SessionService), 'logout').mockReturnValue(logout);
    const push = TestBed.inject(PushService);
    push.device.set(5);
    const leave = vi.spyOn(push, 'leave').mockRejectedValue(new Error('no worker'));
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    return { service: TestBed.inject(LogoutService), navigate, notify, out, leave };
  }

  it('ends at the login page', async () => {
    const { service, navigate, out, leave } = setup(Promise.resolve());
    await service.logout();
    expect(navigate).toHaveBeenCalledWith('/login');
    // With its notifications off, for whoever uses this browser next.
    expect(out).toHaveBeenCalledWith(5);
    expect(leave).toHaveBeenCalled();
  });

  it('stays, and says so, when it could not log out', async () => {
    const failure = new Error('offline');
    const { service, navigate, notify } = setup(Promise.reject(failure));
    await service.logout();
    expect(navigate).not.toHaveBeenCalled();
    expect(notify.mock.error).toHaveBeenCalledWith(failure);
  });

  it('stays when they want to save something first', async () => {
    const { service, out } = setup(Promise.resolve());
    vi.spyOn(TestBed.inject(UnsavedService), 'mayLeave').mockResolvedValue(false);
    await service.logout();
    expect(out).not.toHaveBeenCalled();
  });
});
