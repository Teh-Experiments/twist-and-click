import { TestBed } from '@angular/core/testing';
import { provideTestApp, textOf } from '../../../../../testing/providers';
import { StyleLegendComponent } from './style-legend.component';

describe('StyleLegendComponent', () => {
  it('names each colour: the dance styles, and the recoveries in the accent colour', () => {
    TestBed.configureTestingModule({
      imports: [StyleLegendComponent],
      providers: [provideTestApp()],
    });
    const fixture = TestBed.createComponent(StyleLegendComponent);
    fixture.componentRef.setInput('styles', [
      { id: 1, name: 'Lindy hop', tint: 200 },
      { id: 0, name: null, tint: null },
    ]);
    fixture.detectChanges();
    const keys = [
      ...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>(
        '[data-testid=style-key]',
      ),
    ];

    expect(keys.map((k) => textOf(k))).toEqual(['Lindy hop', 'progress.legend.recovery']);
    expect(keys[0].style.getPropertyValue('--tint')).toBe('200');
    expect(keys[0].querySelector('span')!.className).toContain('bg-(--tint-fill)');
    expect(keys[1].querySelector('span')!.className).toContain('bg-primary');
  });
});
