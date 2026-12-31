import { TestBed } from '@angular/core/testing';
import {
  ConfirmDialogComponent,
  ConfirmData,
  confirm,
  confirmRemoval,
} from './confirm-dialog.component';
import { DialogService } from '../dialog.service';
import { clickButton, provideDialog, provideTestApp, textOf } from '../../../testing/providers';

function render(data: ConfirmData) {
  const dialog = provideDialog(data);
  TestBed.configureTestingModule({
    imports: [ConfirmDialogComponent],
    providers: [provideTestApp(), dialog.providers],
  });
  const fixture = TestBed.createComponent(ConfirmDialogComponent);
  fixture.detectChanges();
  return { el: fixture.nativeElement as HTMLElement, ref: dialog.ref };
}

describe('ConfirmDialogComponent', () => {
  it('asks the question and closes with yes', () => {
    const { el, ref } = render({ title: 'q.title', message: 'q.message', confirm: 'q.yes' });
    expect(textOf(el)).toContain('q.title');
    expect(textOf(el)).toContain('q.message');
    clickButton(el, 'q.yes');
    expect(ref.close).toHaveBeenCalledWith(true);
  });

  it('closes with no', () => {
    const { el, ref } = render({ title: 'q.title', confirm: 'q.yes', tone: 'default' });
    clickButton(el, 'common.cancel');
    expect(ref.close).toHaveBeenCalledWith(false);
  });

  it('names the way out as asked, when "Cancel" would read as doing it', () => {
    const { el, ref } = render({ title: 'q.title', confirm: 'q.cancelIt', dismiss: 'q.back' });
    expect(textOf(el)).not.toContain('common.cancel');
    clickButton(el, 'q.back');
    expect(ref.close).toHaveBeenCalledWith(false);
  });

  it('is red only for what takes something away', () => {
    const last = (data: ConfirmData) => {
      TestBed.resetTestingModule();
      return [...render(data).el.querySelectorAll('button')].at(-1)!;
    };
    const plain = last({ title: 'q.title' });
    expect(plain.textContent).toContain('common.delete');
    expect(last({ title: 'q.title', tone: 'danger' }).className).not.toBe(plain.className);
  });
});

describe('confirm', () => {
  it('is true only when the dialog answered yes', async () => {
    const open = vi.fn().mockResolvedValueOnce(true).mockResolvedValueOnce(undefined);
    const dialogs = { open } as unknown as DialogService;
    expect(await confirm(dialogs, { title: 't' })).toBe(true);
    expect(await confirm(dialogs, { title: 't' })).toBe(false);
    expect(open).toHaveBeenCalledWith(ConfirmDialogComponent, { title: 't' }, 'sm');
  });
});

describe('confirmRemoval', () => {
  it('asks in red, with the words it is given', async () => {
    const open = vi.fn().mockResolvedValue(true);
    const dialogs = { open } as unknown as DialogService;
    expect(await confirmRemoval(dialogs, { title: 't', confirm: 'c' })).toBe(true);
    const asked = { title: 't', confirm: 'c', tone: 'danger' };
    expect(open).toHaveBeenCalledWith(ConfirmDialogComponent, asked, 'sm');
  });
});
