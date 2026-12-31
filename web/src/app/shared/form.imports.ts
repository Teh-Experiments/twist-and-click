import { FormField, FormRoot } from '@angular/forms/signals';
import { HlmCheckboxImports } from '@spartan-ng/helm/checkbox';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmLabelImports } from '@spartan-ng/helm/label';
import { HlmSwitchImports } from '@spartan-ng/helm/switch';
import { HlmTextareaImports } from '@spartan-ng/helm/textarea';
import { ClearDateComponent } from './forms/clear-date/clear-date.component';
import { FieldErrorComponent } from './forms/field-error/field-error.component';
import { FormCareDirective } from './forms/form-care/form-care.directive';
import { FormErrorComponent } from './forms/form-error/form-error.component';
import { PriceBoxDirective } from './forms/price-box/price-box.directive';
import { SelectComponent } from './forms/select/select.component';

/**
 * Form building blocks, for Angular signal forms. The model is a signal,
 * form() wraps it with its rules, and the template binds each field:
 *
 *   <form [formRoot]="form" class="flex flex-col gap-5">
 *     <div hlmField>
 *       <label hlmFieldLabel for="name">Name</label>
 *       <input hlmInput id="name" [formField]="form.name" />
 *       <p hlmFieldDescription>Hint</p>
 *       <app-field-error [field]="form.name" />
 *     </div>
 *   </form>
 *
 * Labels sit above the control; hints and errors wrap under it. Dropdowns are
 * <app-select>, whose options hold any value (number, null…) and can show an icon:
 *   <app-select id="x" [formField]="form.x" [options]="xOptions()" />
 * A price is <input hlmInput appPriceBox>, which takes a comma or a point.
 * An optional date or time has <app-clear-date> beside it, to empty it.
 * Sent with something missing, a form goes to the first field to fill in; left
 * with changes not saved, it asks first (FormCareDirective).
 * What the API says no to as a whole goes in <app-form-error [text]="error()" />.
 */
export const FORM = [
  FormField,
  FormRoot,
  FormCareDirective,
  SelectComponent,
  FieldErrorComponent,
  FormErrorComponent,
  ClearDateComponent,
  PriceBoxDirective,
  HlmFieldImports,
  HlmInputImports,
  HlmLabelImports,
  HlmCheckboxImports,
  HlmSwitchImports,
  HlmTextareaImports,
] as const;
