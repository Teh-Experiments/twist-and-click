import { DeferBlockState, TestBed } from '@angular/core/testing';
import { clickButton, provideTestApp } from '../testing/providers';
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

  it('offers to try again when it opened without a connection, and does so once it is back', () => {
    TestBed.configureTestingModule({ imports: [AppComponent], providers: [provideTestApp()] });
    const fixture = TestBed.createComponent(AppComponent);
    const again = vi.spyOn(AppComponent.prototype as unknown as { again(): void }, 'again');
    again.mockReturnValue();
    window.dispatchEvent(new Event('online'));
    expect(again).not.toHaveBeenCalled();

    TestBed.inject(SessionService).unknown.set(new Error('offline'));
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('router-outlet')).toBeNull();
    clickButton(el, 'common.tryAgain');
    expect(again).toHaveBeenCalledTimes(1);
    window.dispatchEvent(new Event('online'));
    expect(again).toHaveBeenCalledTimes(2);
  });
});
