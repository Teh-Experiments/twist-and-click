import { DeferBlockState, TestBed } from '@angular/core/testing';
import { provideTestApp } from '../testing/providers';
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
});
