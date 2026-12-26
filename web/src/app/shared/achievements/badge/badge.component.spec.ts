import { TestBed } from '@angular/core/testing';
import { provideTestApp, textOf } from '../../../../testing/providers';
import { BadgeComponent } from './badge.component';

describe('BadgeComponent', () => {
  function render(inputs: Record<string, unknown>) {
    TestBed.configureTestingModule({ imports: [BadgeComponent], providers: [provideTestApp()] });
    const fixture = TestBed.createComponent(BadgeComponent);
    for (const [k, v] of Object.entries({ icon: 'iconoirFlash', ...inputs }))
      fixture.componentRef.setInput(k, v);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('draws an earned badge in its colour with its step', () => {
    const el = render({ tone: 'mint', chip: '12', size: 'lg' });
    expect(el.className).toBe('medal medal-lg tone-mint');
    expect(textOf(el)).toBe('12');
    expect(el.querySelector<HTMLElement>('.face')?.dataset['icon']).toBe('iconoirFlash');
    expect(el.getAttribute('aria-hidden')).toBe('true');
  });

  it('draws a badge not earned yet without colour or step', () => {
    const el = render({ tone: 'mint', chip: '12', state: 'locked' });
    expect(el.className).toBe('medal medal-md tone-none');
    expect(el.querySelector('.chip')).toBeNull();
    expect(el.dataset['state']).toBe('locked');
  });

  it('hides what a surprise badge is', () => {
    const el = render({ state: 'secret' });
    expect(el.querySelector<HTMLElement>('.face')?.dataset['icon']).toBe('iconoirHelpCircle');
  });
});
