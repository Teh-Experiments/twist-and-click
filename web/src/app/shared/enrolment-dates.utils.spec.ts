import { EnrolmentsApiService } from '../core/enrolments-api.service';
import { enrolment } from '../../testing/fixtures';
import { DialogService } from './dialog.service';
import { editEnrolmentDates } from './enrolment-dates.utils';

describe('editEnrolmentDates', () => {
  const run = (answer?: { starts_on: string; ends_on: string }) => {
    const updateEnrolmentDates = vi.fn().mockResolvedValue({});
    const open = vi.fn(async (_c: unknown, data: { save: (v: unknown) => Promise<unknown> }) =>
      answer ? data.save(answer) : undefined,
    );
    const saved = editEnrolmentDates(
      { open } as unknown as DialogService,
      { updateEnrolmentDates } as unknown as EnrolmentsApiService,
      enrolment(),
    );
    return { saved, updateEnrolmentDates };
  };

  it('saves the dates, an empty one as none', async () => {
    const { saved, updateEnrolmentDates } = run({ starts_on: '2026-10-05', ends_on: '' });
    expect(await saved).toBe(true);
    expect(updateEnrolmentDates).toHaveBeenCalledWith(40, {
      starts_on: '2026-10-05',
      ends_on: null,
    });
  });

  it('says when it was cancelled', async () => {
    const { saved, updateEnrolmentDates } = run();
    expect(await saved).toBe(false);
    expect(updateEnrolmentDates).not.toHaveBeenCalled();
  });
});
