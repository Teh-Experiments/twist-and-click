import { TestBed } from '@angular/core/testing';
import { classWithCounts } from '../../../../../testing/fixtures';
import { provideTestApp, textOf } from '../../../../../testing/providers';
import { FullClassComponent } from './full-class.component';

describe('FullClassComponent', () => {
  it('speaks up only about a class with no place left', () => {
    TestBed.configureTestingModule({
      imports: [FullClassComponent],
      providers: [provideTestApp()],
    });
    const fixture = TestBed.createComponent(FullClassComponent);
    const shown = (capacity?: number) => {
      const danceClass = capacity === undefined ? undefined : classWithCounts({ capacity });
      fixture.componentRef.setInput('danceClass', danceClass);
      fixture.detectChanges();
      return textOf(fixture.nativeElement as HTMLElement);
    };
    expect(shown()).toBe('');
    // It has ten students.
    expect(shown(11)).toBe('');
    expect(shown(10)).toContain('enrolments.full.');
    expect(shown(9)).toContain('enrolments.overCapacity');
    expect(shown(9)).toContain('enrolments.fullAnyway');
  });
});
