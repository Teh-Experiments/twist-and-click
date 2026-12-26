import { DOCUMENT } from '@angular/common';
import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { ThemeMode } from './models/theme.model';
import { DEFAULT_SKIN } from './skins.config';

const STORAGE_KEY = 'tc.theme';
const HEX = /^#[0-9a-f]{6}$/i;

/**
 * Light or dark appearance, the school's skin and its accent colour.
 *
 * Dark mode follows the device unless the user picks one in Profile. The
 * choice is kept on this device. A school can set one mode for everyone
 * instead, which wins over that choice without forgetting it. The skin and accent colour come from the
 * school's settings: the skin as a <style> with the rules the API makes from
 * its skin.json, scoped by <html data-skin>, and the accent as CSS variables
 * with <html data-accent>, so a skin knows to leave its own colour picks
 * aside. Both change without a rebuild.
 */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly document = inject(DOCUMENT);
  private readonly media = this.document.defaultView?.matchMedia?.('(prefers-color-scheme: dark)');

  /** The styles on the page, by skin: one that is not here cannot be worn. */
  private readonly styles = new Map<string, HTMLStyleElement>();

  /** What the user picked on this device. */
  private readonly chosen = signal<ThemeMode>(readMode());
  /** The mode the school set for everyone, or null while each person picks theirs. */
  readonly lock = signal<ThemeMode | null>(null);
  readonly mode = computed(() => this.lock() ?? this.chosen());
  readonly dark = signal(false);

  constructor() {
    this.media?.addEventListener?.('change', () => this.apply());
    // Paper is white: a page in dark mode is printed in its light colours.
    const window = this.document.defaultView;
    window?.addEventListener('beforeprint', () => this.wear(false));
    window?.addEventListener('afterprint', () => this.apply());
    effect(() => {
      this.mode();
      this.apply();
    });
  }

  setMode(mode: ThemeMode): void {
    try {
      if (mode === 'system') localStorage.removeItem(STORAGE_KEY);
      else localStorage.setItem(STORAGE_KEY, mode);
    } catch {
      // Private browsing can refuse storage; the choice then lasts for this visit.
    }
    this.chosen.set(mode);
  }

  /** Sets the accent colour, a hex value such as #6d28d9, or the skin's own when empty. */
  setAccent(hex: string | null | undefined): void {
    const html = this.document.documentElement;
    if (!hex || !HEX.test(hex)) {
      html.style.removeProperty('--brand');
      html.style.removeProperty('--brand-foreground');
      html.removeAttribute('data-accent');
      return;
    }
    html.style.setProperty('--brand', hex);
    html.style.setProperty('--brand-foreground', readableOn(hex));
    html.setAttribute('data-accent', '');
  }

  /** Puts a skin's styles on the page, ready to wear; again to replace them. */
  addSkin(id: string, css: string): void {
    let style = this.styles.get(id);
    if (!style) {
      style = this.document.createElement('style');
      this.document.head.appendChild(style);
      this.styles.set(id, style);
    }
    style.textContent = css;
  }

  /** Puts on a skin by its id; the default look when its styles are not on the page. */
  setSkin(id: string | null | undefined): string {
    const skin = id && this.styles.has(id) ? id : DEFAULT_SKIN.id;
    this.document.documentElement.setAttribute('data-skin', skin);
    return skin;
  }

  /** The school's skin, accent colour and light or dark mode together, as the session gives them. */
  applySchool(
    school:
      | {
          skin?: string | null;
          skin_css?: string | null;
          accent_color?: string | null;
          theme_lock?: ThemeMode | null;
        }
      | null
      | undefined,
  ): void {
    if (school?.skin && school.skin_css) this.addSkin(school.skin, school.skin_css);
    this.setSkin(school?.skin);
    this.setAccent(school?.accent_color);
    this.lock.set(school?.theme_lock ?? null);
    this.paintBrowserBar();
  }

  private apply(): void {
    const mode = this.mode();
    const dark = mode === 'dark' || (mode === 'system' && !!this.media?.matches);
    this.dark.set(dark);
    this.wear(dark);
    this.paintBrowserBar();
  }

  private wear(dark: boolean): void {
    this.document.documentElement.classList.toggle('dark', dark);
  }

  /** The phone's browser bar takes the colour of the top of the pages, the stage. */
  private paintBrowserBar(): void {
    const stage = getComputedStyle(this.document.documentElement).getPropertyValue('--stage');
    if (!stage) return;
    this.document.querySelector('meta[name=theme-color]')?.setAttribute('content', stage);
  }
}

function readMode(): ThemeMode {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored === 'light' || stored === 'dark' ? stored : 'system';
  } catch {
    return 'system';
  }
}

/** White or near-black text, whichever reads better on the colour (WCAG relative luminance). */
export function readableOn(hex: string): string {
  const channel = (i: number) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  const l = 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
  // Contrast with white is (1.05)/(l+0.05); with black (l+0.05)/0.05. Pick the larger.
  return 1.05 / (l + 0.05) >= (l + 0.05) / 0.05 ? '#ffffff' : '#18181b';
}
