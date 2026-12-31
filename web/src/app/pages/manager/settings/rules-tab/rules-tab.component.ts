import { Component, inject, input, output } from '@angular/core';
import { email, form, required } from '@angular/forms/signals';
import { TranslateService } from '@ngx-translate/core';
import { LanguageService } from '../../../../core/language.service';
import { BadgeFamily } from '../../../../core/models/achievements.model';
import { NotifyService } from '../../../../core/notify.service';
import { SettingsApiService } from '../../../../core/settings-api.service';
import { SchoolSettings } from '../../../../core/school.model';
import { SessionService } from '../../../../core/session.service';
import { FAMILIES } from '../../../../shared/achievements/badge.utils';
import { FORM } from '../../../../shared/form.imports';
import { sendFormOrNotify } from '../../../../shared/forms/form-errors.utils';
import { resetToSaved } from '../../../../shared/forms/keep-typed.utils';
import { sameMomentIn } from '../../../../shared/time-zones.utils';
import { UI } from '../../../../shared/ui.imports';
import { changesOf } from '../../../../shared/changes.utils';
import { countKey } from '../../../../shared/labels.utils';
import { unsavedForm } from '../unsaved-form.utils';
import { RuleSwitchComponent } from './rule-switch/rule-switch.component';
import { languageOptions, optionsFrom } from '../../../../shared/forms/select/select.utils';
import { SelectOption } from '../../../../shared/forms/select/select.component';
import { TimeZoneSelectComponent } from '../../../../shared/forms/time-zone-select/time-zone-select.component';
import { confirm } from '../../../../shared/confirm-dialog/confirm-dialog.component';
import { DialogService } from '../../../../shared/dialog.service';
import { SchoolClockService } from '../../../../core/school-clock.service';

const COMMON_CURRENCIES = ['EUR', 'USD', 'GBP', 'CHF', 'MXN', 'ARS', 'CLP', 'COP', 'BRL', 'CAD'];

/** The school rules of the settings, without the appearance and the recaps. */
export type SchoolRules = Required<
  Omit<
    SchoolSettings,
    | 'accent_color'
    | 'skin'
    | 'theme_lock'
    | 'logo_url'
    | 'logo'
    | 'recaps_enabled'
    | 'recap_days'
    | 'recap_space_mb'
    | 'push_people'
  >
> & { contact_phone: string; contact_email: string };

/** The rules part of saved settings; empty limits are null (no limit). */
export function rulesOf(s: SchoolSettings): SchoolRules {
  return {
    school_name: s.school_name,
    timezone: s.timezone,
    locale: s.locale,
    contact_phone: s.contact_phone ?? '',
    contact_email: s.contact_email ?? '',
    currency: s.currency,
    absence_notice_hours: s.absence_notice_hours,
    max_absences_per_term: s.max_absences_per_term ?? null,
    recovery_days: s.recovery_days ?? null,
    open_spots_enabled: s.open_spots_enabled,
    open_spots_from: s.open_spots_from,
    partner_requests_enabled: s.partner_requests_enabled,
    waitlist_join_enabled: s.waitlist_join_enabled,
    bulletin_board_enabled: s.bulletin_board_enabled,
    push_enabled: s.push_enabled,
    achievements_enabled: s.achievements_enabled,
    achievement_families_off: s.achievement_families_off ?? [],
    two_factor_students: s.two_factor_students,
    two_factor_teachers: s.two_factor_teachers,
    two_factor_managers: s.two_factor_managers,
    erase_former_after_years: s.erase_former_after_years ?? null,
  };
}

/** The rules as the form edits them: each family of badges has its own switch. */
function formOf(s: SchoolSettings) {
  const rules = rulesOf(s);
  const on = (f: BadgeFamily) => !rules.achievement_families_off?.includes(f);
  return { ...rules, families: Object.fromEntries(FAMILIES.map((f) => [f, on(f)])) as Flags };
}
type Flags = Record<BadgeFamily, boolean>;

/** Back to what the API takes: the families left off, as a list. */
function settingsOf({ families, ...rules }: ReturnType<typeof formOf>): SchoolRules {
  return { ...rules, achievement_families_off: FAMILIES.filter((f) => !families[f]) };
}

/**
 * Settings > School rules: name, phone and email, time zone, language, currency,
 * notice hours, the absence limit, how long recoveries last, open spots, whether
 * students can ask for a partner, notifications on phones, who may or must use two-step login, when the
 * data of students who left is deleted, and achievements (everything, or one
 * family of badges at a time).
 */
@Component({
  selector: 'app-rules-tab',
  imports: [UI, FORM, TimeZoneSelectComponent, RuleSwitchComponent],
  templateUrl: './rules-tab.component.html',
  styleUrl: './rules-tab.component.scss',
})
export class RulesTabComponent {
  private readonly api = inject(SettingsApiService);
  private readonly notify = inject(NotifyService);
  private readonly dialogs = inject(DialogService);
  private readonly translate = inject(TranslateService);
  private readonly today = inject(SchoolClockService).today;
  protected readonly session = inject(SessionService);
  protected readonly language = inject(LanguageService);

  readonly settings = input.required<SchoolSettings>();
  readonly saved = output<SchoolSettings>();

  protected readonly languages = languageOptions(this.language.available);
  /** Common currencies first, then every other the browser knows. */
  protected readonly currencies = optionsFrom(
    [...new Set([...COMMON_CURRENCIES, ...Intl.supportedValuesOf('currency')])],
    (c) => c,
    (c) => c,
  );
  protected readonly noticeHours = Array.from({ length: 23 }, (_, i) => ({
    value: i + 2,
    label: `${i + 2} h`,
  }));
  protected readonly absenceLimits: SelectOption<number | null>[] = [
    { value: null, key: 'settings.noLimit' },
    ...Array.from({ length: 30 }, (_, i) => ({ value: i + 1, label: String(i + 1) })),
  ];
  /** How long a recovery lasts, in weeks (stored as days), or no end. */
  protected readonly recoveryDays: SelectOption<number | null>[] = [
    { value: null, key: 'settings.noExpiry' },
    ...[1, 2, 3, 4, 6, 8, 12].map((w) => ({
      value: w * 7,
      key: countKey('count.weeks', w),
      params: { n: w },
    })),
  ];

  /** How many leaders or followers must be missing for the spots to be offered. */
  protected readonly spotsFrom: SelectOption<number>[] = [1, 2, 3, 4, 5, 6].map((n) => ({
    value: n,
    key: countKey('settings.openSpotsFromCount', n),
    params: { n },
  }));

  /** After how many years without classes a former student's data is deleted, or never. */
  protected readonly eraseAfter: SelectOption<number | null>[] = [
    { value: null, key: 'settings.privacy.never' },
    ...[1, 2, 3, 4, 5, 6, 7, 10].map((n) => ({
      value: n,
      key: countKey('settings.privacy.years', n),
      params: { n },
    })),
  ];

  protected readonly families = FAMILIES;
  protected readonly countKey = countKey;

  protected readonly model = unsavedForm(this.settings, formOf);
  protected readonly form = form(
    this.model,
    (p) => {
      required(p.school_name);
      email(p.contact_email);
      required(p.timezone);
      required(p.locale);
      required(p.absence_notice_hours);
    },
    {
      submission: {
        action: (f) =>
          sendFormOrNotify(f, this.notify, async () => {
            if (!(await this.sureOfTimezone())) return;
            const sent = this.model();
            const saved = await this.api.save(
              changesOf(settingsOf(sent), rulesOf(this.settings())),
            );
            resetToSaved(f, sent, formOf(saved));
            this.saved.emit(saved);
            await this.session.load();
            this.notify.success('common.saved');
          }),
      },
    },
  );

  /** Classes already held show at another hour in the new zone: asks first, unless its clocks say the same. */
  private async sureOfTimezone(): Promise<boolean> {
    const [from, to] = [this.settings().timezone, this.model().timezone];
    const before = '19:00';
    const after = sameMomentIn(before, from, to, Number(this.today().slice(0, 4)));
    if (after === before) return true;
    return confirm(this.dialogs, {
      title: 'settings.timezoneChange.title',
      message: this.translate.instant('settings.timezoneChange.message', { before, after }),
      confirm: 'settings.timezoneChange.confirm',
    });
  }
}
