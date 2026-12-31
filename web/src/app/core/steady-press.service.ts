import { Injectable } from '@angular/core';

/** Presses closer together than this are one gesture: nobody reads the page again in between. */
const QUICK_MS = 400;
/** How far a finger wanders between two taps meant for the same place. */
const NEAR_PX = 24;
const CONTROLS =
  'button, a[href], input, select, textarea, label, summary, [role=button], [role=menuitem], [role=option], [role=tab], [role=switch]';

/** A run of quick presses on one place, and what the first of them was on. */
interface Run {
  on: Element | null;
  x: number;
  y: number;
  at: number;
}

/**
 * Keeps a double click, or a few impatient taps, on what the first one was
 * for. When a list closes up after a press, or a button gives way to another,
 * the next press of the run falls on whoever is there now: on the next person
 * of the list, or on a "Cancel". Those presses do nothing. Neither do the ones
 * that fall on what covers the page, which would close the dialog that the
 * first one opened.
 */
@Injectable({ providedIn: 'root' })
export class SteadyPressService {
  private run: Run | null = null;
  private strayed = false;

  start(): void {
    document.addEventListener('pointerdown', (e) => this.press(e), { capture: true });
    document.addEventListener('click', (e) => this.click(e), { capture: true });
  }

  private press(event: PointerEvent): void {
    const { clientX: x, clientY: y } = event;
    const at = Date.now();
    const on = (event.target as Element).closest(CONTROLS);
    const run = this.run;
    const same =
      !!run && at - run.at < QUICK_MS && Math.hypot(x - run.x, y - run.y) < NEAR_PX && !!run.on;
    this.strayed = same && run.on !== on;
    this.run = { on: same ? run.on : on, x, y, at };
  }

  private click(event: MouseEvent): void {
    // The keyboard, and a script, click without pressing anywhere.
    if (!this.strayed || !event.detail) return;
    this.strayed = false;
    event.preventDefault();
    event.stopImmediatePropagation();
  }
}
