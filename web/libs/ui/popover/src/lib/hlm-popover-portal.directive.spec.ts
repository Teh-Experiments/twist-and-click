import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmPopoverImports } from '../index';

@Component({
  imports: [HlmPopoverImports],
  template: `<hlm-popover>
    <button hlmPopoverTrigger>Open</button>
    <hlm-popover-content *hlmPopoverPortal="let ctx">
      <p class="inside">Details</p>
    </hlm-popover-content>
  </hlm-popover>`,
})
class Host {}

describe('HlmPopoverPortal', () => {
  it('renders the popover content in an overlay once the trigger is clicked', async () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    expect(document.querySelector('.inside')).toBeNull();
    fixture.nativeElement.querySelector('button').click();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(document.querySelector('.cdk-overlay-container .inside')!.textContent).toBe('Details');
  });
});
