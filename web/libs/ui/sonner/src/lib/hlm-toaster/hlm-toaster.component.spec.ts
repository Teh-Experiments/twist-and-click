import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { toast } from '@spartan-ng/brain/sonner';
import { HlmToaster } from './hlm-toaster.component';

@Component({
  imports: [HlmToaster],
  template: `<hlm-toaster
    class="test-extra"
    position="top-center"
    label="Mensajes"
    closeLabel="Cerrar mensaje"
    [closeButton]="true"
    [toastOptions]="{ classes: { toast: 'border-2' } }"
  />`,
})
class Host {}

describe('HlmToaster', () => {
  afterEach(() => toast.dismiss());

  it('shows toasts with the rounded look, its own classes and action buttons', async () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const action = vi.fn();
    toast.success('Saved', { action: { label: 'Undo', onClick: action } });
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;
    expect(el.querySelector('.toaster')!.classList).toContain('test-extra');
    const item = el.querySelector<HTMLElement>('[data-sonner-toast]')!;
    expect(item.textContent).toContain('Saved');
    expect(item.className).toContain('rounded-2xl!');
    expect(item.className).toContain('border-2');
    const undo = [...item.querySelectorAll('button')].find((b) => b.textContent!.includes('Undo'))!;
    expect(item.querySelector('[data-close-button]')!.getAttribute('aria-label')).toBe(
      'Cerrar mensaje',
    );
    expect(el.querySelector('section')!.getAttribute('aria-label')).toBe('Mensajes');
    undo.click();
    expect(action).toHaveBeenCalled();
  });
});
