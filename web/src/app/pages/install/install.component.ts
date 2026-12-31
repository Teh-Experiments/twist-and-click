import { Component, DOCUMENT, OnInit, computed, effect, inject, signal } from '@angular/core';
import { form, required } from '@angular/forms/signals';
import { Router } from '@angular/router';
import { TranslateService } from '@ngx-translate/core';
import { LanguageService } from '../../core/language.service';
import { errorMessage } from '../../core/notify.service';
import { SessionService } from '../../core/session.service';
import { FORM } from '../../shared/form.imports';
import { sendForm } from '../../shared/forms/form-errors.utils';
import { deviceTimeZone } from '../../shared/time-zones.utils';
import { UI } from '../../shared/ui.imports';
import { clearDraft, readDraft, saveDraft } from './install-draft.utils';
import { InstallSchool, InstallSchoolComponent } from './install-school/install-school.component';
import { InstallRequest, InstallService, Requirement } from './install.service';
import { optionsFrom } from '../../shared/forms/select/select.utils';

const STEPS = ['install.stepServer', 'install.stepDatabase', 'install.stepSchool'];

/**
 * First-run wizard in three steps: check the server and type the setup code
 * saved on it, connect the database (tried before going on), then the school and its first manager.
 * Only available until installation succeeds.
 */
@Component({
  selector: 'app-install-page',
  imports: [UI, FORM, InstallSchoolComponent],
  templateUrl: './install.component.html',
  styleUrl: './install.component.scss',
})
export class InstallComponent implements OnInit {
  private readonly installer = inject(InstallService);
  private readonly router = inject(Router);
  private readonly session = inject(SessionService);
  private readonly translate = inject(TranslateService);
  private readonly document = inject(DOCUMENT);
  protected readonly language = inject(LanguageService);

  private installed = false;
  /** What was typed before the page was loaded again. */
  private readonly draft = readDraft();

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

  protected readonly school = signal<InstallSchool>({
    school_name: '',
    timezone: deviceTimeZone(),
    locale: null,
    manager_name: '',
    manager_email: '',
    demo_data: false,
    demo_school: 'swingeando',
    ...this.draft?.school,
    manager_password: '',
  });

  constructor() {
    effect(() => {
      const draft = { db: this.dbModel(), school: this.school() };
      if (!this.installed) saveDraft(draft);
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
  protected readonly install = async (): Promise<void> => {
    const school = this.school();
    await this.installer.install({
      ...this.accessModel(),
      db: this.connection(),
      ...school,
      locale: school.locale ?? this.language.current(),
    });
    this.installed = true;
    clearDraft();
    await this.session.load();
    await this.router.navigateByUrl('/login', { state: { email: school.manager_email } });
  };
}
