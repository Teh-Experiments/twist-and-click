import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { SessionService } from '../../core/session.service';
import { askingToLeave, unsavedGuard } from './unsaved.guard';
import { UnsavedService } from './unsaved.service';

describe('unsavedGuard', () => {
  function leave(user: object | null) {
    const mayLeave = vi.fn().mockResolvedValue(false);
    TestBed.configureTestingModule({
      providers: [
        { provide: SessionService, useValue: { user: signal(user) } },
        { provide: UnsavedService, useValue: { mayLeave } },
      ],
    });
    return TestBed.runInInjectionContext(() =>
      (unsavedGuard as () => boolean | Promise<boolean>)(),
    );
  }

  it('asks whoever is logged in', async () => {
    expect(await leave({ id: 1 })).toBe(false);
  });

  it('lets go whoever has been logged out', () => {
    expect(leave(null)).toBe(true);
  });
});

describe('askingToLeave', () => {
  it('guards every page, those inside others too, and keeps their own guards', () => {
    const own = () => true;
    const page = () => Promise.reject(new Error('not opened'));
    const [parent, link] = askingToLeave([
      {
        path: 'manager',
        children: [
          { path: '', loadComponent: page },
          { path: 'edit', loadComponent: page, canDeactivate: [own] },
        ],
      },
      { path: 'old', redirectTo: 'manager' },
    ]);
    expect(parent.canDeactivate).toBeUndefined();
    expect(parent.children!.map((r) => r.canDeactivate)).toEqual([
      [unsavedGuard],
      [own, unsavedGuard],
    ]);
    expect(link.canDeactivate).toBeUndefined();
  });
});
