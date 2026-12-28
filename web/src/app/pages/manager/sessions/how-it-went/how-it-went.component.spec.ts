import { TestBed } from '@angular/core/testing';
import { classStatsDetail, sessionDetail } from '../../../../../testing/fixtures';
import { provideTestApp, textOf } from '../../../../../testing/providers';
import { sessionOutcome } from './session-outcome.utils';
import { HowItWentComponent } from './how-it-went.component';

describe('HowItWentComponent', () => {
  it('shows the figures of the date and links to the class statistics', () => {
    TestBed.configureTestingModule({
      imports: [HowItWentComponent],
      providers: [provideTestApp()],
    });
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    const session = sessionDetail();
    const outcome = sessionOutcome(session, classStatsDetail(), 'en')!;
    const fixture = TestBed.createComponent(HowItWentComponent);
    fixture.componentRef.setInput('session', session);
    fixture.componentRef.setInput('outcome', outcome);
    const pick = vi.fn();
    fixture.componentInstance.pick.subscribe(pick);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(textOf(el)).toContain('session.howItWent');
    expect(textOf(el)).toContain('session.cameOf');
    expect(textOf(el)).not.toContain('visitors.short');
    const row = { ...outcome.row, visitors: 2 };
    fixture.componentRef.setInput('outcome', { ...outcome, row });
    fixture.detectChanges();
    expect(textOf(el)).toContain('visitors.short.other');
    expect(el.querySelector('a')!.getAttribute('href')).toBe('/manager/stats/classes/10?term=7');
    vi.unstubAllGlobals();
  });
});
