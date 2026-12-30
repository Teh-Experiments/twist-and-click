import { TestBed } from '@angular/core/testing';
import { FormErrorComponent } from './form-error.component';

describe('FormErrorComponent', () => {
  it('shows the text as an alert, and nothing without one', () => {
    const fixture = TestBed.createComponent(FormErrorComponent);
    const alert = () => fixture.nativeElement.querySelector('[role=alert]') as HTMLElement | null;
    fixture.componentRef.setInput('text', '');
    fixture.detectChanges();
    expect(alert()).toBeNull();
    fixture.componentRef.setInput('text', 'Already there');
    fixture.detectChanges();
    expect(alert()!.textContent.trim()).toBe('Already there');
  });
});
