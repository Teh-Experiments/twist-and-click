import { school } from './fixtures';
import { HttpErrorResponse } from '@angular/common/http';
import { Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { NotifyService } from '../app/core/notify.service';
import { SessionService } from '../app/core/session.service';
import { provideTestApp } from './providers';

/** Helpers for the specs of the login, forgot and reset password pages. */
export const authSchool = school({ name: 'Swing Lab' });

export function setupAuthPage<T>(component: Type<T>, inputs: Record<string, unknown> = {}) {
  TestBed.configureTestingModule({
    imports: [component],
    providers: [provideTestApp(), { provide: NotifyService, useValue: { success: vi.fn() } }],
  });
  const session = TestBed.inject(SessionService);
  session.school.set(authSchool);
  const router = TestBed.inject(Router);
  vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
  const fixture = TestBed.createComponent(component);
  for (const [k, v] of Object.entries(inputs)) fixture.componentRef.setInput(k, v);
  fixture.detectChanges();
  return { fixture, el: fixture.nativeElement as HTMLElement, session, router };
}

export const validationError = new HttpErrorResponse({
  status: 422,
  error: { message: 'x', errors: { email: ['These credentials do not match.'] } },
});

/** What the API answers for something deleted, or an address nobody has. */
export const notFoundError = new HttpErrorResponse({ status: 404 });
