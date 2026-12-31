import { DeferBlockState, TestBed } from '@angular/core/testing';
import { clickButton, provideTestApp, settle } from '../testing/providers';
import { SessionService } from './core/session.service';
import { AppComponent } from './app.component';

describe('AppComponent', () => {
  it('shows the page, and the toasts once the browser is idle', async () => {
    TestBed.configureTestingModule({ imports: [AppComponent], providers: [provideTestApp()] });
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('router-outlet')).not.toBeNull();

    const [toasts] = await fixture.getDeferBlocks();
    await toasts.render(DeferBlockState.Complete);
    expect(el.querySelector('hlm-toaster')).not.toBeNull();
  });

  it('offers to try again when it opened without a connection, and does so once it is back', async () => {
    TestBed.configureTestingModule({ imports: [AppComponent], providers: [provideTestApp()] });
    const fixture = TestBed.createComponent(AppComponent);
    const reload = vi.spyOn(fixture.componentInstance as unknown as { reload(): void }, 'reload');
    reload.mockReturnValue();
    const session = TestBed.inject(SessionService);
    const load = vi.spyOn(session, 'load').mockRejectedValue(new Error('offline'));
    window.dispatchEvent(new Event('online'));
    expect(load).not.toHaveBeenCalled();

    session.unknown.set(new Error('offline'));
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('router-outlet')).toBeNull();
    // Still without one: loading the page again would leave them outside the app.
    clickButton(el, 'common.tryAgain');
    await settle(fixture);
    expect(load).toHaveBeenCalledTimes(1);
    expect(reload).not.toHaveBeenCalled();

    load.mockResolvedValue();
    window.dispatchEvent(new Event('online'));
    await settle(fixture);
    expect(reload).toHaveBeenCalledTimes(1);
  });
});
