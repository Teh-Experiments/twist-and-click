import { Component, OnDestroy, computed, inject, input, output, signal } from '@angular/core';
import { NotifyService } from '../../../../core/notify.service';
import { SettingsApiService } from '../../../../core/settings-api.service';
import { SchoolSettings, ThemeMode } from '../../../../core/school.model';
import { SessionService } from '../../../../core/session.service';
import { DEFAULT_SKIN } from '../../../../core/skins.config';
import { ThemeService } from '../../../../core/theme.service';
import { UI } from '../../../../shared/ui.imports';
import { changesOf } from '../../../../shared/changes.utils';
import { SchoolLogoComponent } from '../../../../shared/ui/school-logo/school-logo.component';
import { LogoImageService } from '../logo-image.service';
import { SkinPickerComponent } from './skin-picker/skin-picker.component';
import { SkinsService } from './skin-picker/skins.service';
import { ThemeLockComponent } from './theme-lock/theme-lock.component';
import { loader } from '../../../../shared/loader.utils';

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
  private readonly logoImage = inject(LogoImageService);
  private readonly skins = inject(SkinsService);

  readonly settings = input.required<SchoolSettings>();
  readonly saved = output<SchoolSettings>();

  protected readonly swatches = SWATCHES;
  protected readonly busy = signal(false);
  protected readonly loaded = loader(
    () => true,
    () => this.skins.load(),
  );

  private readonly savedSkin = computed(() => this.settings().skin ?? DEFAULT_SKIN.id);
  /** The skin being tried out; null while it is the saved one. */
  private readonly triedSkin = signal<string | null>(null);
  protected readonly skin = computed(() => this.triedSkin() ?? this.savedSkin());
  protected readonly skinInfo = computed(() => this.skins.find(this.skin()));

  private readonly savedAccent = computed(() => this.settings().accent_color ?? null);
  /** The colour being tried out: undefined while it is the saved one, null for the skin's own. */
  private readonly tried = signal<string | null | undefined>(undefined);
  /** The accent colour, or null for the skin's own colours. */
  protected readonly accent = computed(() => {
    const t = this.tried();
    return t === undefined ? this.savedAccent() : t;
  });
  private readonly savedLock = computed(() => this.settings().theme_lock ?? null);
  /** The mode for everyone being tried out: undefined while it is the saved one. */
  private readonly triedLock = signal<ThemeMode | null | undefined>(undefined);
  /** Light, dark or as the device for everyone, or null while each person picks theirs. */
  protected readonly lock = computed(() => {
    const t = this.triedLock();
    return t === undefined ? this.savedLock() : t;
  });
  /** undefined: keep the saved logo; null: remove it; a string: the new logo. */
  private readonly newLogo = signal<string | null | undefined>(undefined);
  protected readonly logoPreview = computed(() => {
    const n = this.newLogo();
    return n === undefined ? (this.settings().logo_url ?? null) : n;
  });
  protected readonly dirty = computed(
    () =>
      this.newLogo() !== undefined ||
      this.accent() !== this.savedAccent() ||
      this.skin() !== this.savedSkin() ||
      this.lock() !== this.savedLock(),
  );

  ngOnDestroy(): void {
    // Leaving without saving puts the saved look back.
    this.theme.applySchool(this.session.school());
  }

  protected setSkin(id: string): void {
    this.triedSkin.set(id);
    this.theme.setSkin(id);
  }

  /**
   * A skin was added, replaced or removed. The school may be wearing it, so
   * its settings and styles are read again; what is being tried out stays.
   */
  protected async skinChanged(id: string): Promise<void> {
    try {
      if (id === this.savedSkin()) this.saved.emit(await this.api.settings());
      await this.session.load();
    } catch (err) {
      this.notify.error(err);
    }
    // A removed one gives way to the saved skin or, when that is the one gone, the default.
    if (this.skins.find(this.skin()).id !== this.skin()) this.triedSkin.set(null);
    this.theme.setSkin(this.skins.find(this.skin()).id);
  }

  /** A colour on top of the skin, or null for the skin's own colours. */
  protected setAccent(hex: string | null): void {
    this.tried.set(hex ? hex.toLowerCase() : null);
    this.theme.setAccent(hex);
  }

  /** One mode for everyone, or null to let each person pick theirs. */
  protected setLock(mode: ThemeMode | null): void {
    this.triedLock.set(mode);
    this.theme.lock.set(mode);
  }

  protected reset(): void {
    this.tried.set(undefined);
    this.triedLock.set(undefined);
    this.triedSkin.set(null);
    this.newLogo.set(undefined);
    this.theme.setSkin(this.savedSkin());
    this.theme.setAccent(this.savedAccent());
    this.theme.lock.set(this.savedLock());
  }

  protected removeLogo(): void {
    this.newLogo.set(this.settings().logo_url ? null : undefined);
  }

  protected async pickLogo(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    try {
      this.newLogo.set(await this.logoImage.shrink(file));
    } catch {
      this.notify.error(null, 'settings.appearance.badImage');
    }
  }

  async save(): Promise<void> {
    this.busy.set(true);
    try {
      const look = { accent_color: this.accent(), skin: this.skin(), theme_lock: this.lock() };
      const payload: Partial<SchoolSettings> = changesOf(look, {
        accent_color: this.savedAccent(),
        skin: this.savedSkin(),
        theme_lock: this.savedLock(),
      });
      if (this.newLogo() !== undefined) payload.logo = this.newLogo();
      const saved = await this.api.saveSettings(payload);
      this.tried.set(undefined);
      this.triedLock.set(undefined);
      this.triedSkin.set(null);
      this.newLogo.set(undefined);
      this.saved.emit(saved);
      await this.session.load();
      this.theme.applySchool(this.session.school());
      this.notify.success('common.saved');
    } catch (err) {
      this.notify.error(err);
    } finally {
      this.busy.set(false);
    }
  }
}
