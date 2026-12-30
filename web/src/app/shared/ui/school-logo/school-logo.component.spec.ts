import { school } from '../../../../testing/fixtures';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { SessionService } from '../../../core/session.service';
import { renderHost, provideTestApp, textOf } from '../../../../testing/providers';
import { SchoolLogoComponent } from './school-logo.component';

@Component({ imports: [SchoolLogoComponent], template: '<app-school-logo [size]="40" />' })
class LogoHost {}

describe('SchoolLogoComponent', () => {
  const named = (name: string, logo_url: string | null = null) => school({ name, logo_url });

  it("shows the school's logo when it has one", () => {
    TestBed.configureTestingModule({ imports: [LogoHost], providers: [provideTestApp()] });
    TestBed.inject(SessionService).school.set(named('Swing Lab', '/logo.webp'));
    const { el } = renderHost(LogoHost, true);
    expect(el.querySelector('img')!.getAttribute('src')).toBe('/logo.webp');
  });

  it('else the initials of its first two words', () => {
    TestBed.configureTestingModule({ imports: [LogoHost], providers: [provideTestApp()] });
    const session = TestBed.inject(SessionService);
    session.school.set(named('swing & tango lab'));
    const { el, fixture } = renderHost(LogoHost, true);
    expect(textOf(el).trim()).toBe('ST');
    session.school.set(null);
    fixture.detectChanges();
    expect(textOf(el).trim()).toBe('·');
  });
});
