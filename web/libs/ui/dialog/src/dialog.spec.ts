import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { type BrnDialogRef } from '@spartan-ng/brain/dialog';
import {
  HlmDialog,
  HlmDialogFooter,
  HlmDialogHeader,
  HlmDialogImports,
  HlmDialogService,
  HlmDialogTrigger,
  askBeforeDismiss,
  dialogHeld,
  holdDialog,
} from './index';

@Component({
  imports: [HlmDialogFooter, HlmDialogHeader, HlmDialogTrigger, HlmDialog],
  template: `
    <div hlmDialogFooter class="mine"></div>
    <div hlmDialogHeader class="mine"></div>
    <button hlmDialogTrigger class="mine"></button>
    <hlm-dialog class="mine"></hlm-dialog>
  `,
})
class Parts {}

@Component({
  imports: [HlmDialogImports],
  template: `
    <hlm-dialog>
      <button hlmDialogTrigger>Open</button>
      <hlm-dialog-content *hlmDialogPortal="let ctx" class="test-extra">
        <hlm-dialog-header>
          <h3 hlmDialogTitle class="test-extra">Title</h3>
          <p hlmDialogDescription class="test-extra">Words</p>
        </hlm-dialog-header>
        <hlm-dialog-footer><button hlmDialogClose class="done">Done</button></hlm-dialog-footer>
      </hlm-dialog-content>
    </hlm-dialog>
  `,
})
class Host {}

async function open() {
  const fixture = TestBed.createComponent(Host);
  fixture.detectChanges();
  const trigger: HTMLButtonElement = fixture.nativeElement.querySelector('button');
  trigger.click();
  fixture.detectChanges();
  await fixture.whenStable();
  return { fixture, trigger, find: (q: string) => document.querySelector<HTMLElement>(q)! };
}

@Component({
  selector: 'test-dialog-body',
  template: '<p class="body">Hello</p>',
})
class Body {}

const openBody = (disableClose?: boolean) =>
  TestBed.inject(HlmDialogService).open(Body, { disableClose }) as BrnDialogRef<never>;

async function settle() {
  await new Promise((r) => setTimeout(r));
  TestBed.tick();
}

describe('HlmDialog', () => {
  it('gives each part its look, and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Parts);
    fixture.detectChanges();
    const parts: Element[] = [...fixture.nativeElement.querySelectorAll('.mine')];
    expect(parts.map((part) => part.getAttribute('data-slot'))).toEqual([
      'dialog-footer',
      'dialog-header',
      'dialog-trigger',
      null,
    ]);
    // Only what has no look of its own is left with just that.
    const plain = parts.filter((part) => part.classList.length === 1);
    expect(plain.map((part) => part.getAttribute('data-slot'))).toEqual(['dialog-trigger', null]);
  });

  it('HlmDialogClose closes the dialog it sits in', async () => {
    const { fixture, trigger, find } = await open();
    expect(find('.done').getAttribute('data-slot')).toBe('dialog-close');
    find('.done').click();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(trigger.getAttribute('data-state')).toBe('closed');
  });

  it('HlmDialogContent is the open panel, with a close button', async () => {
    const { fixture, trigger, find } = await open();
    const content = find('[data-slot="dialog-content"]');
    expect(content.getAttribute('data-state')).toBe('open');
    expect(content.classList).toContain('test-extra');
    const close = content.querySelector<HTMLButtonElement>('button.absolute')!;
    expect(close.textContent).toContain('Close');
    close.click();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(trigger.getAttribute('data-state')).toBe('closed');
  });

  it('HlmDialogContent has no working close button while the dialog is held open', () => {
    const ref = TestBed.inject(HlmDialogService).open<never>(Host);
    TestBed.tick();
    const panels = document.querySelectorAll('[data-slot="dialog-content"]');
    const close = panels[panels.length - 1].querySelector<HTMLButtonElement>('button.absolute')!;
    holdDialog(ref, true);
    TestBed.tick();
    expect(close.disabled).toBe(true);
    holdDialog(ref, false);
    TestBed.tick();
    expect(close.disabled).toBe(false);
    ref.close();
  });

  it('HlmDialogDescription styles the description and describes the dialog with it', async () => {
    const { find } = await open();
    const el = find('[data-slot="dialog-description"]');
    expect(el.classList).toContain('text-muted-foreground');
    expect(el.classList).toContain('test-extra');
    expect(find('[role="dialog"]').getAttribute('aria-describedby')).toBe(el.id);
  });

  it('HlmDialogOverlay dims the page behind the open dialog', async () => {
    const { find } = await open();
    expect(find('.cdk-overlay-backdrop').classList).toContain('bg-black/10');
  });

  it('HlmDialogPortal renders the content in an overlay once the trigger is clicked', async () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    expect(document.querySelector('[data-slot="dialog-content"]')).toBeNull();
    const { find, trigger } = await open();
    expect(find('[data-slot="dialog-content"]').getAttribute('data-state')).toBe('open');
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
  });

  it('HlmDialogTitle styles the title and names the dialog with it', async () => {
    const { find } = await open();
    const el = find('[data-slot="dialog-title"]');
    expect(el.classList).toContain('font-medium');
    expect(el.classList).toContain('test-extra');
    expect(find('[role="dialog"]').getAttribute('aria-labelledby')).toBe(el.id);
  });

  it('ignoreOnceClosing takes no more clicks or sends once the dialog has closed', () => {
    const ref = openBody();
    TestBed.tick();
    const body = document.querySelector<HTMLElement>('test-dialog-body .body')!;
    const heard = vi.fn((event: Event) => event.preventDefault());
    const send = () => {
      body.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
      body.click();
    };
    body.addEventListener('click', heard);
    body.addEventListener('submit', heard);
    send();
    expect(heard).toHaveBeenCalledTimes(2);
    ref.close();
    send();
    expect(heard).toHaveBeenCalledTimes(2);
  });

  it('holdDialog keeps one dialog open until it is let go', () => {
    const [one, other] = [openBody(), openBody()];
    holdDialog(one, true);
    expect([dialogHeld(one)(), dialogHeld(other)()]).toEqual([true, false]);
    expect(one.dismiss('escape')).toBe(false);
    expect(other.dismiss('escape')).toBe(true);
    holdDialog(one, false);
    expect(dialogHeld(one)()).toBe(false);
    expect(one.dismiss('escape')).toBe(true);
  });

  it('holdDialog does not let go of one that never closes that way', () => {
    const ref = openBody(true);
    holdDialog(ref, true);
    holdDialog(ref, false);
    expect(ref.dismiss('escape')).toBe(false);
    ref.close();
  });

  it('HlmDialogService opens a component in a dialog with its classes, close button and label', async () => {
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

  it('HlmDialogService can leave out the close button, with no options at all otherwise', async () => {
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

  it('askBeforeDismiss closes only on a yes, and asks once at a time', async () => {
    const ref = openBody();
    const answers: ((yes: boolean) => void)[] = [];
    const mayClose = vi.fn(() => new Promise<boolean>((done) => answers.push(done)));
    askBeforeDismiss(ref, mayClose);
    ref.dismiss('escape');
    ref.dismiss('escape');
    expect(mayClose).toHaveBeenCalledOnce();
    answers[0](false);
    await settle();
    expect(ref.open).toBe(true);
    ref.dismiss('escape');
    answers[1](true);
    await settle();
    expect(ref.open).toBe(false);
    ref.dismiss('escape');
    expect(mayClose).toHaveBeenCalledTimes(2);
  });

  it('askBeforeDismiss does not ask about a dialog held open', () => {
    const ref = openBody();
    const mayClose = vi.fn();
    askBeforeDismiss(ref, mayClose);
    holdDialog(ref, true);
    ref.dismiss('escape');
    expect(mayClose).not.toHaveBeenCalled();
    ref.close();
  });

  it('asks before the X closes it, as before Escape', async () => {
    const ref = TestBed.inject(HlmDialogService).open(Body);
    await settle();
    const mayClose = vi.fn().mockResolvedValue(false);
    askBeforeDismiss(ref, mayClose);
    document.querySelector<HTMLElement>('[data-slot="dialog-close"]')!.click();
    await settle();
    expect(mayClose).toHaveBeenCalledOnce();
    expect(ref.open).toBe(true);
    ref.close();
  });
});
