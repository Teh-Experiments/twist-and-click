import { TestBed } from '@angular/core/testing';
import { inHours } from '../../../../../testing/fixtures';
import { provideTestApp } from '../../../../../testing/providers';
import { recap } from '../../../../../testing/recaps.fixtures';
import { Recap } from '../../../../core/models/recap.model';
import { NewRecapsComponent } from './new-recaps.component';

describe('NewRecapsComponent', () => {
  function render(recaps: Recap[]) {
    TestBed.configureTestingModule({
      imports: [NewRecapsComponent],
      providers: [provideTestApp()],
    });
    const fixture = TestBed.createComponent(NewRecapsComponent);
    fixture.componentRef.setInput('recaps', recaps);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('shows at most two from the last 7 days, with a link to all', () => {
    const el = render([
      recap({ id: 1, published_at: inHours(-2) }),
      recap({ id: 2, published_at: null }),
      recap({ id: 3, published_at: inHours(-24 * 8) }),
      recap({ id: 4, published_at: inHours(-24 * 6) }),
      recap({ id: 5, published_at: inHours(-24 * 6.5) }),
    ]);
    const links = [...el.querySelectorAll('a')].map((a) => a.getAttribute('href'));
    expect(links).toEqual(['/student/recaps', '/student/recaps/1', '/student/recaps/4']);
  });

  it('draws nothing without new ones', () => {
    expect(render([]).querySelector('section')).toBeNull();
  });
});
