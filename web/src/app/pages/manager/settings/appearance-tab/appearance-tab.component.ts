import { Component, OnDestroy, computed, inject, input, output, signal } from '@angular/core';
import { NotifyService } from '../../../../core/notify.service';
import { SettingsApiService } from '../../../../core/settings-api.service';
import { SchoolSettings, ThemeMode } from '../../../../core/school.model';
import { SessionService } from '../../../../core/session.service';
import { ThemeService } from '../../../../core/theme.service';
import { UI } from '../../../../shared/ui.imports';
import { actionRunner } from '../../../../shared/action-runner.utils';
import { changesOf } from '../../../../shared/changes.utils';
import { SchoolLogoComponent } from '../../../../shared/ui/school-logo/school-logo.component';
import { shrinkImage } from '../../../../shared/shrink-image.utils';
import { LOGO_IMAGE } from './logo.config';
import { SkinPickerComponent } from './skin-picker/skin-picker.component';
import { SkinsService } from './skin-picker/skins.service';
import { ThemeLockComponent } from './theme-lock/theme-lock.component';
import { loader } from '../../../../shared/loader.utils';
import { pickedFile } from '../../../../shared/picked-file.utils';
import { askBeforeLosing } from '../../../../shared/unsaved/ask-before-losing.utils';

/** What this tab changes about how the app looks for everyone. */
interface Look {
  skin: string;
  /** On top of the skin; null for the skin's own colours. */
  accent_color: string | null;
  /** Light, dark or as the device for everyone; null while each person picks theirs. */
  theme_lock: ThemeMode | null;
  /** An image; null for the app's own logo. */
  logo: string | null;
}

/** Accent colours offered as one-tap choices, after "the skin's own". */
const SWATCHES = ['#4338ca', '#1d4ed8', '#0f766e', '#15803d', '#be123c', '#c2410c', '#334155'];

/**
 * Settings > Appearance: the school's skin (its colours, fonts and corners),
 * logo, accent colour on top of the skin, and light or dark for everyone.
 * They are tried out on the whole app at once; leaving without saving puts
 * the saved ones back.
 */
@Component({
  selector: 'app-appearance-tab',
  imports: [UI, SchoolLogoComponent, SkinPickerComponent, ThemeLockComponent],
  providers: [SkinsService],
  templateUrl: './appearance-tab.component.html',
  styleUrl: './appearance-tab.component.scss',
})
export class AppearanceTabComponent implements OnDestroy {
  private readonly api = inject(SettingsApiService);
  private readonly notify = inject(NotifyService);
  protected readonly session = inject(SessionService);
  private readonly theme = inject(ThemeService);
  private readonly skins = inject(SkinsService);

  readonly settings = input.required<SchoolSettings>();
  readonly saved = output<SchoolSettings>();

  protected readonly swatches = SWATCHES;
  private readonly action = actionRunner();
  protected readonly busy = this.action.busy;
  protected readonly loaded = loader(() => this.skins.load());

  private readonly savedLook = computed<Look>(() => {
    const s = this.settings();
    return {
      skin: s.skin,
      accent_color: s.accent_color ?? null,
      theme_lock: s.theme_lock ?? null,
      logo: s.logo_url ?? null,
    };
  });
  /** What is being tried out and not saved yet: a key is here only once something was picked. */
  private readonly tried = signal<Partial<Look>>({});
  protected readonly look = computed<Look>(() => ({ ...this.savedLook(), ...this.tried() }));
  private readonly changes = computed(() => changesOf(this.look(), this.savedLook()));
  protected readonly dirty = computed(() => Object.keys(this.changes()).length > 0);
  protected readonly skinInfo = computed(() => this.skins.find(this.look().skin));

  constructor() {
    askBeforeLosing(() => this.dirty());
  }

  ngOnDestroy(): void {
    // Leaving without saving puts the saved look back.
    this.theme.applySchool(this.session.school());
  }

  private pick(part: Partial<Look>): void {
    this.tried.update((tried) => ({ ...tried, ...part }));
  }

  protected setSkin(id: string): void {
    this.pick({ skin: id });
    this.theme.setSkin(id);
  }

  /**
   * A skin was added, replaced or removed. The school may be wearing it, so
   * its settings and styles are read again; what is being tried out stays.
   */
  protected async skinChanged(id: string): Promise<void> {
    try {
      if (id === this.savedLook().skin) this.saved.emit(await this.api.get());
      await this.session.load();
    } catch (err) {
      this.notify.error(err);
    }
    // A removed one gives way to the saved skin or, when that is the one gone, the default.
    if (this.skinInfo().id !== this.look().skin) {
      this.tried.update(({ skin: _gone, ...others }) => others);
    }
    this.theme.setSkin(this.skinInfo().id);
  }

  /** A colour on top of the skin, or null for the skin's own colours. */
  protected setAccent(hex: string | null): void {
    this.pick({ accent_color: hex ? hex.toLowerCase() : null });
    this.theme.setAccent(hex);
  }

  /** One mode for everyone, or null to let each person pick theirs. */
  protected setLock(mode: ThemeMode | null): void {
    this.pick({ theme_lock: mode });
    this.theme.lock.set(mode);
  }

  protected reset(): void {
    this.tried.set({});
    this.wear(this.savedLook());
  }

  private wear(look: Look): void {
    this.theme.setSkin(look.skin);
    this.theme.setAccent(look.accent_color);
    this.theme.lock.set(look.theme_lock);
  }

  protected removeLogo(): void {
    this.pick({ logo: null });
  }

  protected async pickLogo(event: Event): Promise<void> {
    const file = pickedFile(event);
    if (!file) return;
    try {
      this.pick({ logo: await shrinkImage(file, LOGO_IMAGE) });
    } catch {
      this.notify.failed('settings.appearance.badImage');
    }
  }

  async save(): Promise<void> {
    await this.action.run(async () => {
      const sent = this.tried();
      const saved = await this.api.save(this.changes());
      // What was picked while it was being saved is still to be saved.
      this.tried.update((now) => changesOf(now, sent));
      this.saved.emit(saved);
      await this.session.load();
      this.theme.applySchool(this.session.school());
      this.wear(this.look());
    }, 'common.saved');
  }
}
