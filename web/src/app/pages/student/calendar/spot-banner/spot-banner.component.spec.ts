import { TestBed } from '@angular/core/testing';
import { availableSpot } from '../../../../../testing/fixtures';
import { provideTestApp, textOf } from '../../../../../testing/providers';
import { SpotBannerComponent } from './spot-banner.component';

describe('SpotBannerComponent', () => {
  function render(total: number) {
    TestBed.configureTestingModule({
      imports: [SpotBannerComponent],
      providers: [provideTestApp()],
    });
    const fixture = TestBed.createComponent(SpotBannerComponent);
    fixture.componentRef.setInput('spot', availableSpot());
    fixture.componentRef.setInput('total', total);
    let taken = 0;
    fixture.componentInstance.take.subscribe(() => taken++);
    fixture.detectChanges();
    return { el: fixture.nativeElement as HTMLElement, taken: () => taken };
  }

  it('offers the first open spot and links to the others', () => {
    const { el, taken } = render(3);
    expect(textOf(el)).toContain('student.spotBanner');
    expect(textOf(el)).toContain('22');
    expect(el.querySelector('a[href="/student/spots"]')).not.toBeNull();
    el.querySelector<HTMLButtonElement>('button')!.click();
    expect(taken()).toBe(1);
  });

  it('has no link when it is the only spot', () => {
    const { el } = render(1);
    expect(el.querySelector('a')).toBeNull();
  });
});
