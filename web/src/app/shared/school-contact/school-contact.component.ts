import { Component, ElementRef, afterNextRender, computed, inject, input } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { SessionService } from '../../core/session.service';
import { scrollToWhileLoading } from '../scroll-to.utils';
import { UI } from '../ui.imports';

/**
 * How to reach the school: its phone and email, each a link that calls or
 * writes. A card on the profile (a link there with #contact lands on it), or
 * one line where someone may need to ask. Nothing when the school gave none.
 */
@Component({
  selector: 'app-school-contact',
  imports: [UI],
  host: { class: 'block empty:hidden' },
  templateUrl: './school-contact.component.html',
  styleUrl: './school-contact.component.scss',
})
export class SchoolContactComponent {
  private readonly session = inject(SessionService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  /** A card with buttons, instead of one line. */
  readonly card = input(false);

  /** The links, in the order people use them on a phone. */
  protected readonly ways = computed(() => {
    const contact = this.session.contact();
    const ways: { icon: string; label: string; value: string; href: string }[] = [];
    if (contact?.phone)
      ways.push({
        icon: 'iconoirPhone',
        label: 'contact.call',
        value: contact.phone,
        href: 'tel:' + contact.phone.replace(/[^+\d]/g, ''),
      });
    if (contact?.email)
      ways.push({
        icon: 'iconoirMail',
        label: 'contact.write',
        value: contact.email,
        href: 'mailto:' + contact.email,
      });
    return ways;
  });

  constructor() {
    const show = () => {
      const section = this.host.nativeElement.querySelector('section');
      if (section) scrollToWhileLoading(section);
    };
    const route = inject(ActivatedRoute);
    if (route.snapshot.fragment === 'contact') afterNextRender(show);
    // The link can also be used from the profile itself.
    route.fragment.pipe(takeUntilDestroyed()).subscribe((f) => f === 'contact' && show());
  }
}
