import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmDialogService } from './hlm-dialog.service';

@Component({
  selector: 'test-dialog-body',
  template: '<p class="body">Hello</p>',
})
class Body {}

async function settle() {
  await new Promise((r) => setTimeout(r));
  TestBed.tick();
}

describe('HlmDialogService', () => {
  it('opens a component in a dialog with its classes, close button and label', async () => {
    const ref = TestBed.inject(HlmDialogService).open(Body, {
      contentClass: 'test-extra',
      backdropClass: 'test-backdrop',
      closeLabel: 'Shut',
      context: { name: 'x' },
    });
    await settle();
    const content = document.querySelector<HTMLElement>('[data-slot="dialog-content"]')!;
    expect(content.querySelector('.body')!.textContent).toBe('Hello');
    expect(content.classList).toContain('test-extra');
    expect(content.querySelector('button')!.textContent).toContain('Shut');
    expect(document.querySelector('.cdk-overlay-backdrop')!.classList).toContain('test-backdrop');
    ref.close();
    await settle();
  });

  it('can leave out the close button, with no options at all otherwise', async () => {
    const service = TestBed.inject(HlmDialogService);
    const plain = service.open(Body);
    await settle();
    expect(document.querySelector('[data-slot="dialog-content"] button')).not.toBeNull();
    plain.close();
    const bare = service.open(Body, { showCloseButton: false, context: 'not an object' });
    await settle();
    const contents = document.querySelectorAll('[data-slot="dialog-content"]');
    expect(contents[contents.length - 1].querySelector('button')).toBeNull();
    bare.close();
  });
});
