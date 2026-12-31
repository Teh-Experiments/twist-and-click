import type { Page } from '@playwright/test';

/** A piece of text that reads too faintly on what is behind it. */
export interface LowContrast {
  text: string;
  ratio: number;
  needed: number;
  colour: string;
  background: string;
}

export interface Contrast {
  /** How many pieces of text were measured: none, or few, means the page wasn't there to measure. */
  measured: number;
  faint: LowContrast[];
}

/**
 * Text on the page under WCAG AA contrast: 4.5:1, or 3:1 for large text
 * (24 px, or 18.66 px bold). Checks every visible element with text of its
 * own against the first solid background behind it, blending see-through
 * colours on the way. Skipped: disabled controls (WCAG exempts them), text
 * on pictures or gradients (no single colour to measure against) and text
 * inside anything faded on purpose.
 */
export async function lowContrast(page: Page): Promise<Contrast> {
  return page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    type Rgba = [number, number, number, number];
    // Any CSS colour (oklch, color-mix...) as sRGB, through the canvas.
    const rgba = (css: string): Rgba => {
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = '#000';
      ctx.fillStyle = css;
      ctx.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
      return [r, g, b, a / 255];
    };
    const over = (top: Rgba, below: Rgba): Rgba => {
      const a = top[3];
      return [
        top[0] * a + below[0] * (1 - a),
        top[1] * a + below[1] * (1 - a),
        top[2] * a + below[2] * (1 - a),
        1,
      ];
    };
    const lum = ([r, g, b]: Rgba) => {
      const c = (v: number) => {
        const s = v / 255;
        return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * c(r) + 0.7152 * c(g) + 0.0722 * c(b);
    };
    const ratio = (a: Rgba, b: Rgba) => {
      const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
      return (x + 0.05) / (y + 0.05);
    };

    /** The colour behind an element, or null when it is a picture or gradient. */
    const behind = (el: Element): Rgba | null => {
      const layers: Rgba[] = [];
      for (let e: Element | null = el; e; e = e.parentElement) {
        const s = getComputedStyle(e);
        if (s.backgroundImage !== 'none') return null;
        const c = rgba(s.backgroundColor);
        if (c[3] > 0) layers.push(c);
        if (c[3] >= 1) break;
      }
      let colour: Rgba = rgba(getComputedStyle(document.body).backgroundColor);
      if (colour[3] < 1) colour = [255, 255, 255, 1];
      for (const layer of layers.reverse()) colour = over(layer, colour);
      return colour;
    };
    const faded = (el: Element) => {
      for (let e: Element | null = el; e; e = e.parentElement) {
        if (+getComputedStyle(e).opacity < 1) return true;
      }
      return false;
    };

    const faint: LowContrast[] = [];
    let measured = 0;
    for (const el of Array.from(document.body.querySelectorAll('*'))) {
      const own = Array.from(el.childNodes)
        .filter((n) => n.nodeType === Node.TEXT_NODE)
        .map((n) => n.textContent ?? '')
        .join('')
        .trim();
      if (!own || !(el instanceof HTMLElement)) continue;
      if (el.closest('[disabled], [aria-disabled="true"], .sr-only, svg, [aria-hidden="true"]')) continue;
      const rect = el.getBoundingClientRect();
      if (!rect.width || !rect.height || el.checkVisibility?.({ visibilityProperty: true }) === false) continue;
      if (faded(el)) continue;
      const style = getComputedStyle(el);
      const bg = behind(el);
      if (!bg) continue;
      const fg = over(rgba(style.color), bg);
      const size = parseFloat(style.fontSize);
      const large = size >= 24 || (size >= 18.66 && +style.fontWeight >= 700);
      const needed = large ? 3 : 4.5;
      const r = ratio(fg, bg);
      measured++;
      if (r < needed - 0.05) {
        faint.push({
          text: own.slice(0, 60),
          ratio: Math.round(r * 100) / 100,
          needed,
          colour: style.color,
          background: `rgb(${bg.slice(0, 3).map(Math.round).join(' ')})`,
        });
      }
    }
    return { measured, faint };
  });
}
