import { HttpErrorResponse } from '@angular/common/http';
import { mockDialogs } from '../../../testing/providers';
import { DialogService } from '../dialog.service';
import { askFirst } from './ask-first.utils';

describe('askFirst', () => {
  const conflict = new HttpErrorResponse({
    status: 409,
    error: { message: 'Takes 3 students out', confirm_required: true },
  });
  const question = { title: 'Delete?', confirm: 'Delete' };
  const ask = (dialogs: { mock: unknown }, send: (yes: boolean) => Promise<string>) =>
    askFirst(dialogs.mock as DialogService, question, send);

  it('sends it without a question when nobody loses anything', async () => {
    const dialogs = mockDialogs();
    expect(await ask(dialogs, async (yes) => `sent ${yes}`)).toBe('sent false');
    expect(dialogs.mock.open).not.toHaveBeenCalled();
  });

  it('shows what goes and sends it again after a yes', async () => {
    const dialogs = mockDialogs(true);
    const send = vi.fn().mockRejectedValueOnce(conflict).mockResolvedValueOnce('done');
    expect(await ask(dialogs, send)).toBe('done');
    expect(send).toHaveBeenLastCalledWith(true);
    expect(dialogs.mock.open).toHaveBeenCalledWith(
      expect.anything(),
      { ...question, message: 'Takes 3 students out', tone: 'danger' },
      'sm',
    );
  });

  it('asks what fits the numbers in the answer', async () => {
    const error = { message: 'Ana has two', confirm_required: true, impact: { busy: 1 } };
    const dialogs = mockDialogs(true);
    const send = vi.fn().mockRejectedValueOnce(new HttpErrorResponse({ status: 409, error }));
    await askFirst(
      dialogs.mock as unknown as DialogService,
      (impact) => ({ title: `${impact.busy} busy`, tone: 'default' }),
      send,
    );
    expect(dialogs.mock.open).toHaveBeenCalledWith(
      expect.anything(),
      { title: '1 busy', message: 'Ana has two', tone: 'default' },
      'sm',
    );
  });

  it('leaves it after a no', async () => {
    const send = vi.fn().mockRejectedValueOnce(conflict);
    expect(await ask(mockDialogs(false), send)).toBe(false);
    expect(send).toHaveBeenCalledTimes(1);
  });

  it('passes any other error on', async () => {
    const other = new HttpErrorResponse({ status: 409, error: { message: 'x' } });
    await expect(ask(mockDialogs(), () => Promise.reject(other))).rejects.toBe(other);
  });
});
