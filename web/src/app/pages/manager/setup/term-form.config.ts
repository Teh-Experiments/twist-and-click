import { FormDialogField } from '../../../shared/form-dialog/form-dialog.component';

/** The form of a term, in School > Terms and in the guide to change terms. */
export const TERM_FIELDS: FormDialogField[] = [
  { key: 'name', label: 'setup.name', type: 'text', required: true },
  { key: 'starts_on', label: 'setup.from', type: 'date', required: true },
  { key: 'ends_on', label: 'setup.to', type: 'date', required: true },
  {
    key: 'period',
    label: 'setup.term.period',
    type: 'select',
    required: true,
    options: ['monthly', 'bimonthly', 'quarterly'].map((p) => ({
      value: p,
      label: `setup.term.periods.${p}`,
    })),
  },
];
