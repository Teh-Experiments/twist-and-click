import { HttpErrorResponse } from '@angular/common/http';
import { NotifyService } from '../../core/notify.service';
import { mockDialogs, mockNotify } from '../../../testing/providers';
import { DialogService } from '../dialog.service';
import { removeNotice } from './remove-notice.utils';

describe('removeNotice', () => {
  const used = new HttpErrorResponse({
    status: 409,
    error: { message: 'Already used', confirm_required: true },
  });

  function setup(...answers: unknown[]) {
    const dialogs = mockDialogs(...answers);
    const notify = mockNotify();
    const send = vi.fn().mockRejectedValueOnce(used).mockResolvedValue(null);
    const remove = () =>
      removeNotice(
        dialogs.mock as unknown as DialogService,
        notify.mock as unknown as NotifyService,
        send,
      );
    return { remove, send, open: dialogs.mock.open, success: notify.mock.success };
  }

  it('asks when the recovery was used or the place is covered, and goes on after a yes', async () => {
    const { remove, send, open, success } = setup(true);
    await remove();
    expect(open.mock.calls[0][1]).toMatchObject({ message: 'Already used' });
    expect(send.mock.calls).toEqual([[false], [true]]);
    expect(success).toHaveBeenCalledWith('common.saved');
  });

  it('changes nothing after a no', async () => {
    const { remove, send, success } = setup(false);
    await remove();
    expect(send).toHaveBeenCalledTimes(1);
    expect(success).not.toHaveBeenCalled();
  });
});
