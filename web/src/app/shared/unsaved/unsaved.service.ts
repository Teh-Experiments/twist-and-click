import { Dialog } from '@angular/cdk/dialog';
import { Injectable, inject } from '@angular/core';
import { NavigationEnd, NavigationStart, Router } from '@angular/router';
import { BrnDialogRef } from '@spartan-ng/brain/dialog';
import { confirmRemoval } from '../confirm-dialog/confirm-dialog.component';
import { pathOf } from '../../core/previous-page.service';
import { DialogService } from '../dialog.service';

/** Something being filled in: whether it holds changes nobody has saved, and the dialog it is in, if any. */
interface Watched {
  changed: () => boolean;
  dialog: BrnDialogRef | null;
}

/**
 * Asks "Leave without saving?" before typed changes are lost, and only then:
 * when a dialog is closed by Escape, the X or a tap outside, and when a page
 * is left (`unsavedGuard`). "Cancel" says what it does, so it asks nothing.
 * Every form is watched by itself (FormCareDirective); what is changed without
 * one says so with `askBeforeLosing`.
 */
@Injectable({ providedIn: 'root' })
export class UnsavedService {
  private readonly dialogs = inject(DialogService);
  private readonly open = inject(Dialog);
  private readonly router = inject(Router);
  private readonly watched = new Set<Watched>();
  /** The question on screen, and what it is about. */
  private asking: { dialog?: BrnDialogRef; answer: Promise<boolean> } | null = null;

  /**
   * The browser's Back closes the dialogs on screen, but only once the page is
   * really left: the library would close them before anything could be asked
   * (`closeOnNavigation` is off in app.config.ts). When only its filters or
   * its tab change, the page asks nothing, so a dialog with changes stays.
   */
  start(): void {
    let back = false;
    let page = '';
    this.router.events.subscribe((e) => {
      if (e instanceof NavigationStart) back = e.navigationTrigger === 'popstate';
      if (!(e instanceof NavigationEnd)) return;
      const left = page !== pathOf(e.urlAfterRedirects);
      page = pathOf(e.urlAfterRedirects);
      if (back && (left || !this.loses())) this.open.closeAll();
    });
  }

  /** Watches it until the function it answers is called. */
  watch(changed: () => boolean, dialog: BrnDialogRef | null): () => void {
    const one: Watched = { changed, dialog };
    this.watched.add(one);
    return () => this.watched.delete(one);
  }

  /** Whether the page, or `dialog`, can go: nothing would be lost, or they say it can be. */
  async mayLeave(dialog?: BrnDialogRef): Promise<boolean> {
    if (!this.loses(dialog)) return true;
    // Back pressed again with the question on screen: its answer is for that one too.
    if (this.asking && this.asking.dialog === dialog) return this.asking.answer;
    const answer = confirmRemoval(this.dialogs, {
      title: 'unsaved.title',
      message: 'unsaved.message',
      confirm: 'unsaved.leave',
      dismiss: 'unsaved.stay',
    });
    this.asking = { dialog, answer };
    return answer.finally(() => (this.asking = null));
  }

  private loses(dialog?: BrnDialogRef): boolean {
    return [...this.watched].some((w) => (!dialog || w.dialog === dialog) && w.changed());
  }
}
