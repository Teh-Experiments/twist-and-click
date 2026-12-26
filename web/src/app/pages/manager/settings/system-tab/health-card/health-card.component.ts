import { Component, computed, inject } from '@angular/core';
import { LanguageService } from '../../../../../core/language.service';
import { NotifyService } from '../../../../../core/notify.service';
import { SystemApiService } from '../../../../../core/system-api.service';
import { HealthCheck, HealthState } from '../../../../../core/school.model';
import { formatBytes } from '../../../../../shared/bytes.utils';
import { formatDate, relativeFrom } from '../../../../../shared/dates.utils';
import { UI } from '../../../../../shared/ui.imports';
import { loader } from '../../../../../shared/loader.utils';

/** The values a check's sentence can mention. */
interface HealthParams {
  url: string;
  when: string;
  folders: string;
  files: string;
  downloaded: string;
  free: string;
  used: string;
  limit: string;
  version: string;
  date: string;
  managers: string;
  services: string;
  domain: string;
}

const ICONS: Record<HealthState, string> = {
  ok: 'iconoirCheckCircle',
  warn: 'iconoirWarningTriangle',
  fail: 'iconoirXmarkCircle',
  unknown: 'iconoirInfoCircle',
};

const CIRCLES: Record<HealthState, string> = {
  ok: 'bg-mint text-mint-ink',
  warn: 'bg-peach text-peach-ink',
  fail: 'bg-pink text-pink-ink',
  unknown: 'bg-muted text-muted-foreground',
};

/**
 * Settings > System > Health: the install guide's security list, checked by
 * the app itself (HTTPS, api/.env closed, scheduled task, email, SPF and DKIM, folders,
 * secret files, database copies, disk space, PHP version and its zip extension,
 * the way to people's phones), and "Copy diagnostic info" to paste in an email
 * to whoever helps the school.
 */
@Component({
  selector: 'app-health-card',
  imports: [UI],
  templateUrl: './health-card.component.html',
  styleUrl: './health-card.component.scss',
})
export class HealthCardComponent {
  private readonly api = inject(SystemApiService);
  private readonly notify = inject(NotifyService);
  private readonly language = inject(LanguageService);

  protected readonly health = loader(
    () => true,
    () => this.api.health(),
  );
  /** Checks that are not green, worst first, so they show at the top. */
  protected readonly checks = computed(() => {
    const order: HealthState[] = ['fail', 'warn', 'unknown', 'ok'];
    return [...(this.health.value()?.checks ?? [])].sort(
      (a, b) => order.indexOf(a.state) - order.indexOf(b.state),
    );
  });
  protected readonly toFix = computed(
    () => this.checks().filter((c) => c.state === 'fail' || c.state === 'warn').length,
  );
  protected readonly icons = ICONS;
  protected readonly circles = CIRCLES;

  async copy(): Promise<void> {
    try {
      const text = await this.api.diagnostics();
      await navigator.clipboard.writeText(text);
      this.notify.success('settings.health.copied');
    } catch (err) {
      this.notify.error(err, 'settings.health.copyFailed');
    }
  }

  /**
   * The sentence for a check: settings.health.<key>.<state>, "latest" for a PHP
   * newer than the list, what was found for the sender's domain, and "never"
   * for copies of which none was ever downloaded.
   */
  protected sentence(c: HealthCheck): string {
    if (c.key === 'sender' && c.detail?.found) return `settings.health.sender.${c.detail.found}`;
    if (c.key === 'copies' && c.state === 'warn' && !c.detail?.last_download)
      return 'settings.health.copies.never';
    const latest = c.key === 'php' && c.state === 'ok' && !c.detail?.support_ends;
    return `settings.health.${c.key}.${latest ? 'latest' : c.state}`;
  }

  protected params(c: HealthCheck): HealthParams {
    const d = c.detail ?? {};
    const lang = this.language.current();
    const when = d.last_run ?? d.tested_at ?? d.last_copy;
    return {
      url: d.url ?? '',
      when: when ? relativeFrom(when, lang) : '',
      folders: (d.folders ?? []).join(', '),
      files: (d.files ?? []).join(', '),
      downloaded: d.last_download ? relativeFrom(d.last_download, lang) : '',
      free: d.free === undefined ? '' : formatBytes(d.free, lang),
      used: d.used ? formatBytes(d.used, lang) : '0 MB',
      limit: d.limit ? formatBytes(d.limit, lang) : '',
      version: d.version ?? '',
      date: d.support_ends ? formatDate(d.support_ends, lang, { dateStyle: 'long' }) : '',
      managers: (d.managers ?? []).join(', '),
      services: (d.services ?? []).join(', '),
      domain: d.domain ?? '',
    };
  }
}
