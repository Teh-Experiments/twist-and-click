import { HttpErrorResponse } from '@angular/common/http';
import { mockDialogs } from '../../../testing/providers';
import { DialogService } from '../dialog.service';
import { removeNotice } from './remove-notice.utils';

describe('removeNotice', () => {
  const used = new HttpErrorResponse({
    status: 409,
    error: { message: 'Already used', confirm_required: true },
  });

  function setup(...answers: unknown[]) {
    const dialogs = mockDialogs(...answers);
    const send = vi.fn().mockRejectedValueOnce(used).mockResolvedValue(null);
    const remove = () => removeNotice(dialogs.mock as unknown as DialogService, send);
    return { remove, send, open: dialogs.mock.open };
  }

  it('asks when the recovery was used or the place is covered, and goes on after a yes', async () => {
    const { remove, send, open } = setup(true);
    expect(await remove()).toBeNull();
    expect(open.mock.calls[0][1]).toMatchObject({ message: 'Already used' });
    expect(send.mock.calls).toEqual([[false], [true]]);
  });

  it('changes nothing after a no', async () => {
    const { remove, send } = setup(false);
    expect(await remove()).toBe(false);
    expect(send).toHaveBeenCalledTimes(1);
  });
});
