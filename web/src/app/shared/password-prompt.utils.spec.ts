import { formDialogs } from '../../testing/providers';
import { DialogService } from './dialog.service';
import { withPassword } from './password-prompt.utils';

describe('withPassword', () => {
  const prompt = { title: 'x.title', hint: 'x.hint', submitLabel: 'x.go', danger: true };

  it('asks for the password in a dialog and runs the action with it', async () => {
    const dialogs = formDialogs({ current_password: 'secret' }).mock;
    const action = vi.fn().mockResolvedValue({ rows: 3 });

    const done = await withPassword(dialogs as unknown as DialogService, prompt, action);

    expect(dialogs.open.mock.calls[0][1]).toMatchObject({
      title: 'x.title',
      submitLabel: 'x.go',
      danger: true,
      fields: [
        {
          key: 'current_password',
          label: 'managers.yourPassword',
          type: 'password',
          required: true,
          hint: 'x.hint',
        },
      ],
    });
    expect(action).toHaveBeenCalledWith('secret');
    expect(done).toEqual({ rows: 3 });
  });

  it('does nothing when the dialog is closed', async () => {
    const dialogs = formDialogs(undefined).mock;
    const action = vi.fn();
    expect(await withPassword(dialogs as unknown as DialogService, prompt, action)).toBeUndefined();
    expect(action).not.toHaveBeenCalled();
  });
});
