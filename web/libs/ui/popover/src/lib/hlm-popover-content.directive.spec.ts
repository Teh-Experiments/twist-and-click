import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmPopoverImports } from '../index';

@Component({
  imports: [HlmPopoverImports],
  template: `<hlm-popover>
    <button hlmPopoverTrigger>Open</button>
    <hlm-popover-content *hlmPopoverPortal="let ctx" class="test-extra"
      >Details</hlm-popover-content
    >
  </hlm-popover>`,
})
class Host {}

describe('HlmPopoverContent', () => {
  it('is the floating panel, open while its popover is', async () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    fixture.nativeElement.querySelector('button').click();
    fixture.detectChanges();
    await fixture.whenStable();
    const panel = document.querySelector<HTMLElement>('[data-slot="popover-content"]')!;
    expect(panel.getAttribute('data-state')).toBe('open');
    expect(panel.classList).toContain('bg-popover');
    expect(panel.classList).toContain('test-extra');
  });
});
