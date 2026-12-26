import {
  Component,
  DOCUMENT,
  OnInit,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { email, form, required } from '@angular/forms/signals';
import { Router } from '@angular/router';
import { TranslateService } from '@ngx-translate/core';
import { LanguageService } from '../../core/language.service';
import { errorMessage } from '../../core/notify.service';
import { SessionService } from '../../core/session.service';
import { FORM } from '../../shared/form.imports';
import { sendForm } from '../../shared/forms/form-errors.utils';
import { strongPassword } from '../../shared/forms/password.validators';
import { PasswordRulesComponent } from '../../shared/ui/password-rules/password-rules.component';
import { deviceTimeZone } from '../../shared/time-zones.utils';
import { TimeZoneSelectComponent } from '../../shared/forms/time-zone-select/time-zone-select.component';
import { UI } from '../../shared/ui.imports';
import { InstallDraftService } from './install-draft.service';
import { InstallRequest, InstallService, Requirement } from './install.service';
import { keyedOptions, optionsFrom } from '../../shared/forms/select/select.utils';

const STEPS = ['install.stepServer', 'install.stepDatabase', 'install.stepSchool'];

/**
 * First-run wizard in three steps: check the server and type the setup code
 * saved on it, connect the database (tried before going on), then the school and its first manager.
 * Only available until installation succeeds.
 */
@Component({
  selector: 'app-install-page',
  imports: [UI, FORM, PasswordRulesComponent, TimeZoneSelectComponent],
  templateUrl: './install.component.html',
  styleUrl: './install.component.scss',
})
export class InstallComponent implements OnInit {
  private readonly installer = inject(InstallService);
  private readonly drafts = inject(InstallDraftService);
  private readonly router = inject(Router);
  private readonly session = inject(SessionService);
  private readonly translate = inject(TranslateService);
  private readonly document = inject(DOCUMENT);
  protected readonly language = inject(LanguageService);

  private installed = false;
  /** What was typed before the page was loaded again. */
  private readonly draft = this.drafts.read();

  protected readonly steps = STEPS;
  protected readonly step = signal(0);
  protected readonly requirements = signal<Requirement[]>([]);
  protected readonly requirementsOk = signal(false);
  /** The hosting serves files from api/: it ignores api/.htaccess. */
  protected readonly filesExposed = computed(() =>
    this.requirements().some((r) => r.key === 'private' && !r.ok),
  );
  /** Passwords typed here would travel in the clear: the page is not on https (a local try is fine). */
  protected readonly insecure =
    this.document.location.protocol === 'http:' &&
    !['localhost', '127.0.0.1', '[::1]'].includes(this.document.location.hostname);
  protected readonly error = signal('');
  protected readonly codeFolder = signal<string | null>(null);
  protected readonly codeError = signal('');
  protected readonly languages = optionsFrom(
    this.language.available,
    (l): string => l.code,
    (l) => l.label,
  );

  /** Proves the visitor can reach the server's files, so a stranger cannot install. */
  private readonly accessModel = signal({ setup_code: '' });
  protected readonly access = form(this.accessModel, (p) => required(p.setup_code), {
    submission: {
      action: (f) =>
        sendForm(f, this.codeError, this.translate, async () => {
          await this.installer.checkCode(this.accessModel().setup_code);
          this.step.set(1);
        }),
    },
  });

  private readonly dbModel = signal({
    host: 'localhost',
    port: 3306 as number | null,
    database: '',
    username: '',
    ...this.draft?.db,
    password: '',
  });
  protected readonly db = form(
    this.dbModel,
    (p) => {
      required(p.host);
      required(p.port);
      required(p.database);
      required(p.username);
    },
    {
      submission: {
        // Tried now: a wrong password is said here, not after filling in the school.
        action: (f) =>
          sendForm(f, this.dbError, this.translate, async () => {
            await this.installer.checkDatabase(this.accessModel().setup_code, this.connection());
            this.step.set(2);
          }),
      },
    },
  );
  protected readonly dbError = signal('');

  private connection(): InstallRequest['db'] {
    return { driver: 'mysql', ...this.dbModel(), port: this.dbModel().port ?? 3306 };
  }

  /** The example schools the install can load, each with its own skin. */
  protected readonly demoSchools = keyedOptions(
    ['swingeando', 'bosque', 'cabaret'],
    'install.demoSchools.',
  );

  private readonly schoolModel = signal({
    school_name: '',
    timezone: deviceTimeZone(),
    manager_name: '',
    manager_email: '',
    demo_data: false,
    demo_school: 'swingeando',
    ...this.draft?.school,
    locale: this.draft?.school.locale ?? this.language.current(),
    manager_password: '',
  });
  protected readonly school = form(
    this.schoolModel,
    (p) => {
      required(p.school_name);
      required(p.timezone);
      required(p.locale);
      required(p.manager_name);
      required(p.manager_email);
      email(p.manager_email);
      required(p.manager_password);
      strongPassword(p.manager_password);
    },
    {
      submission: { action: (f) => sendForm(f, this.error, this.translate, () => this.install()) },
    },
  );

  /** Another language than the wizard's was picked for the school. */
  private readonly ownLocale = computed(
    () => !!this.draft?.school.locale || this.school.locale().dirty(),
  );

  constructor() {
    // The school's language is the wizard's, until another is picked for it.
    effect(() => {
      const locale = this.language.current();
      if (untracked(this.ownLocale)) return;
      this.schoolModel.update((m) => ({ ...m, locale }));
    });
    effect(() => {
      const school = this.schoolModel();
      const locale = this.ownLocale() ? school.locale : null;
      const draft = { db: this.dbModel(), school: { ...school, locale } };
      if (!this.installed) this.drafts.save(draft);
    });
  }

  ngOnInit(): void {
    this.checkRequirements();
  }

  /** Met or not met. */
  protected look(req: Requirement): { icon: string; colour: string; label: string } {
    return req.ok
      ? { icon: 'iconoirCheckCircle', colour: 'text-success', label: 'install.reqOk' }
      : { icon: 'iconoirXmarkCircle', colour: 'text-destructive', label: 'install.reqBad' };
  }

  async checkRequirements(): Promise<void> {
    try {
      const status = await this.installer.status();
      const code_folder = status.code_folder;
      // The server no longer calls its own address before the setup code is known: the browser looks.
      const open = await this.installer.privateFilesOpen();
      const requirements = [...status.requirements, { key: 'private', ok: !open }];
      this.requirements.set(requirements);
      this.codeFolder.set(code_folder);
      this.requirementsOk.set(requirements.every((r) => r.ok));
    } catch (err) {
      this.requirements.set([{ key: 'api', ok: false, detail: errorMessage(err, this.translate) }]);
      this.requirementsOk.set(false);
    }
  }

  /** Installs, then sends the new manager to log in. */
  private async install(): Promise<void> {
    const school = this.schoolModel();
    await this.installer.install({
      ...this.accessModel(),
      db: this.connection(),
      ...school,
    });
    this.installed = true;
    this.drafts.clear();
    await this.session.load();
    await this.router.navigateByUrl('/login', { state: { email: school.manager_email } });
  }
}
