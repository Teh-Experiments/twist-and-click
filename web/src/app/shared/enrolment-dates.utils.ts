import { EnrolmentsApiService } from '../core/enrolments-api.service';
import { Enrolment } from '../core/school.model';
import { DialogService } from './dialog.service';
import { openForm } from './form-dialog/form-dialog.component';

/**
 * Corrects an enrolment's first and last day in a dialog, e.g. for someone who
 * joined a week before being added. Resolves with whether it was saved.
 */
export async function editEnrolmentDates(
  dialogs: DialogService,
  api: EnrolmentsApiService,
  e: Enrolment,
): Promise<boolean> {
  const saved = await openForm(dialogs, {
    title: 'enrolments.datesTitle',
    fields: [
      {
        key: 'starts_on',
        label: 'enrolments.firstDay',
        type: 'date',
        hint: 'enrolments.firstDayHint',
      },
      {
        key: 'ends_on',
        label: 'enrolments.lastDay',
        type: 'date',
        hint: 'enrolments.lastDayHint',
      },
    ],
    value: e,
    save: (v: Pick<Enrolment, 'starts_on' | 'ends_on'>) =>
      api.updateEnrolmentDates(e.id, {
        starts_on: v.starts_on || null,
        ends_on: v.ends_on || null,
      }),
  });
  return !!saved;
}
