import { Component, computed, effect, inject, linkedSignal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { TranslatePipe } from '@ngx-translate/core';
import { HlmDropdownMenuImports } from '@spartan-ng/helm/dropdown-menu';
import { HlmSheetImports } from '@spartan-ng/helm/sheet';
import { filter, map } from 'rxjs';
import { Role } from '../../core/session.model';
import { SessionService } from '../../core/session.service';
import { NoticesService } from '../../core/notices.service';
import { BulletinBoardService } from '../../core/bulletin-board.service';
import { RecapsService } from '../../core/recaps.service';
import { SchoolEventsService } from '../../core/school-events.service';
import { StudentSpotsService } from '../../core/student-spots.service';
import { InstallAppService } from '../../shared/install-app/install-app.service';
import { countKey } from '../../shared/labels.utils';
import { SchoolLogoComponent } from '../../shared/ui/school-logo/school-logo.component';
import { UpdatePanelComponent } from '../update-panel/update-panel.component';
import { NoticesBellComponent } from './notices-bell/notices-bell.component';
import { UserMenuComponent } from './user-menu/user-menu.component';
import {
  MANAGER_NAV,
  MANAGER_TABS,
  NavGroup,
  NavItem,
  STUDENT_NAV,
  STUDENT_TABS,
  TEACHER_NAV,
  TEACHER_TABS,
  sectionFor,
} from './navigation.config';
import { initials } from '../../shared/student-avatar.utils';

/** Each role's menu and bottom bar; with `more`, a last tab opens the rest of the menu. */
const NAV: Record<Role, { nav: NavGroup[]; tabs: NavItem[]; more: boolean }> = {
  manager: { nav: MANAGER_NAV, tabs: MANAGER_TABS, more: true },
  teacher: { nav: TEACHER_NAV, tabs: TEACHER_TABS, more: false },
  student: { nav: STUDENT_NAV, tabs: STUDENT_TABS, more: true },
};

/** A dot in the menu: its test id, the translation key that says what it is, and how many there are. */
interface MenuNews {
  dot: string;
  key: string;
  n: number;
}

/**
 * Logged-in layout. On wide screens: a dark sidebar with the school, the menu
 * by role and the user's menu. On phones: a dark top bar that runs into the
 * stage of the main screens, and a floating bottom bar with the four main
 * places, each one tap away; the current one shows its name.
 */
@Component({
  selector: 'app-shell',
  imports: [
    RouterOutlet,
    RouterLink,
    NgIcon,
    TranslatePipe,
    HlmDropdownMenuImports,
    HlmSheetImports,
    SchoolLogoComponent,
    UpdatePanelComponent,
    NoticesBellComponent,
    UserMenuComponent,
  ],
  templateUrl: './shell.component.html',
  styleUrl: './shell.component.scss',
  host: { '(document:visibilitychange)': 'cameBack()' },
})
export class ShellComponent {
  protected readonly session = inject(SessionService);
  private readonly spots = inject(StudentSpotsService);
  private readonly events = inject(SchoolEventsService);
  private readonly recaps = inject(RecapsService);
  private readonly board = inject(BulletinBoardService);
  private readonly notices = inject(NoticesService);
  protected readonly install = inject(InstallAppService);
  private readonly router = inject(Router);

  private readonly role = computed(() => NAV[this.session.user()?.role ?? 'student']);
  protected readonly nav = computed(() =>
    this.role().nav.map((g) => ({
      ...g,
      items: g.items.filter(
        (i) => (!i.recaps || this.recaps.enabled()) && (!i.board || this.board.enabled()),
      ),
    })),
  );
  protected readonly tabs = computed(() => this.role().tabs);
  protected readonly hasMore = computed(() => this.role().more);
  /** Everything in the menu that is not a bottom-bar tab. */
  protected readonly moreGroups = computed(() =>
    this.nav()
      .map((g) => ({ ...g, items: g.items.filter((i) => !this.tabs().includes(i)) }))
      .filter((g) => g.items.length),
  );
  protected readonly countKey = countKey;
  protected readonly spotCount = computed(() => this.spots.available().length);
  /** What is new in the places outside the bottom bar: its dot goes on More. */
  protected readonly newsInMore = computed(() =>
    this.moreGroups()
      .flatMap((g) => g.items.map((i) => this.news(i)))
      .filter((n) => n !== null),
  );

  protected readonly initials = computed(() => initials(this.session.user()?.name ?? ''));

  private readonly url = toSignal(
    this.router.events.pipe(
      filter((e): e is NavigationEnd => e instanceof NavigationEnd),
      map((e) => e.urlAfterRedirects),
    ),
    { initialValue: this.router.url },
  );
  /** Every place in the menus of the current role. */
  private readonly items = computed<NavItem[]>(() => [
    ...this.nav().flatMap((g) => g.items),
    ...this.tabs(),
  ]);

  /** The path of the highlighted menu item; see sectionFor. */
  protected readonly section = linkedSignal<{ url: string; items: NavItem[] }, string | null>({
    source: () => ({ url: this.url(), items: this.items() }),
    computation: ({ url, items }, previous) => sectionFor(url, items, previous?.value ?? null),
  });

  /** "Skip to the content": a plain #main link would open the home page, as links follow <base href>. */
  protected toContent(event: Event): void {
    event.preventDefault();
    document.getElementById('main')?.focus();
  }

  /** What the dot beside a menu item is about, or null without one. */
  protected news(item: NavItem): MenuNews | null {
    let news: MenuNews | null = null;
    if (item.eventsBadge)
      news = { dot: 'events-dot', key: 'events.newCount', n: this.events.fresh().length };
    if (item.recaps)
      news = { dot: 'recaps-dot', key: 'recaps.newCount', n: this.recaps.fresh().length };
    if (item.board) {
      const n = this.board.waiting().length;
      news = { dot: 'board-dot', key: countKey('board.waiting', n), n };
    }
    return news?.n ? news : null;
  }

  protected isActive(item: NavItem): boolean {
    return this.section() === item.path;
  }

  /** My profile, which a manager reaches from the More sheet on phones. */
  protected readonly onProfile = computed(() => this.url().split(/[?#]/)[0] === '/profile');

  /** The More tab is lit for its pages, My profile included. */
  protected readonly onMorePage = computed(
    () => this.onProfile() || this.moreGroups().some((g) => g.items.some((i) => this.isActive(i))),
  );

  /** "Install the app" was pressed in the More sheet. */
  protected installNext = false;

  /** Once the sheet is gone and More has the focus back, which the steps return on closing. */
  protected moreClosed(): void {
    if (this.installNext) void this.install.install();
    this.installNext = false;
  }

  constructor() {
    effect(() => {
      const role = this.session.user()?.role;
      if (!role || this.session.updateRequired()) return;
      void this.notices.refreshQuietly();
      if (role === 'manager') return;
      if (role === 'student') {
        void this.spots.refresh();
        void this.recaps.refreshQuietly();
        void this.board.refreshQuietly();
      }
      void this.events.refreshQuietly();
    });
  }

  /** Back in the app, perhaps because of a notification: the bell and the board catch up. */
  protected cameBack(): void {
    if (document.hidden || this.session.updateRequired()) return;
    void this.notices.refreshQuietly();
    void this.board.refreshQuietly();
  }
}
