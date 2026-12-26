import { TestBed } from '@angular/core/testing';
import { provideTestApp } from '../../../../testing/providers';
import { EventPosterComponent } from './event-poster.component';

describe('EventPosterComponent', () => {
  function render(inputs: Record<string, unknown>) {
    TestBed.configureTestingModule({
      imports: [EventPosterComponent],
      providers: [provideTestApp()],
    });
    const fixture = TestBed.createComponent(EventPosterComponent);
    for (const [k, v] of Object.entries(inputs)) fixture.componentRef.setInput(k, v);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const icon = (fixture.componentInstance as unknown as { info(): { icon: string } }).info().icon;
    return Object.assign(el, { icon });
  }

  it('shows the poster, filling the box or whole', () => {
    let el = render({ kind: 'party', src: 'api/events/1/poster?v=a', alt: 'Poster' });
    const img = el.querySelector('img')!;
    expect(img.getAttribute('src')).toBe('api/events/1/poster?v=a');
    expect(img.alt).toBe('Poster');
    expect(img.className).toContain('object-cover');
    TestBed.resetTestingModule();
    el = render({ kind: 'party', src: 'x', contain: true });
    expect(el.querySelector('img')!.className).toContain('object-contain');
  });

  it("draws the kind's colour and icon without a poster", () => {
    const el = render({ kind: 'workshop' });
    expect(el.querySelector('img')).toBeNull();
    expect(el.querySelector('ng-icon')).not.toBeNull();
    expect(el.icon).toBe('iconoirLearning');
    expect(el.querySelector('div')!.className).toContain('bg-');
  });

  it('falls back to the last kind for one it does not know', () => {
    const el = render({ kind: 'unknown' });
    expect(el.icon).toBe('iconoirCalendar');
  });
});
