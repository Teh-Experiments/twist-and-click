import { LANGUAGES } from '../../../core/language.service';
import { FormDialogField } from '../../../shared/form-dialog/form-dialog.component';

export const STUDENT_FIELDS: FormDialogField[] = [
  { key: 'name', label: 'setup.name', type: 'text', required: true },
  { key: 'email', label: 'auth.email', type: 'email', required: true },
  { key: 'phone', label: 'students.phone', type: 'tel' },
  {
    key: 'locale',
    label: 'nav.language',
    type: 'select',
    options: [
      { value: null, label: 'students.schoolLanguage' },
      ...LANGUAGES.map((l) => ({ value: l.code, label: l.label })),
    ],
  },
];
