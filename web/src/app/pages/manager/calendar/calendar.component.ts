import { NgTemplateOutlet } from '@angular/common';
import { Component, OnInit, computed, effect, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { HlmTabsImports } from '@spartan-ng/helm/tabs';
import { LanguageService } from '../../../core/language.service';
import { SessionDatesApiService } from '../../../core/session-dates-api.service';
import { ClassesApiService } from '../../../core/classes-api.service';
import { SetupApiService } from '../../../core/setup-api.service';
import { DanceClass } from '../../../core/school.model';
import { ManagerEventsService } from '../../../core/manager-events.service';
import { occurrences, onDay } from '../../../shared/events/event-dates.utils';
import { CalendarEventsComponent } from './calendar-events/calendar-events.component';
import { addDays, addMinutes, formatDate, weekdayNames } from '../../../shared/dates.utils';
import { DialogService } from '../../../shared/dialog.service';
import { disciplineTint } from '../../../shared/discipline-colour.utils';
import { loader } from '../../../shared/loader.utils';
import { UI } from '../../../shared/ui.imports';
import { CalendarDay, CalendarService } from '../../../shared/calendar/calendar.service';
import { ClassDialogComponent, ClassDialogData } from './class-dialog/class-dialog.component';
import { SessionBlockComponent } from '../../../shared/calendar/session-block/session-block.component';
import { shownWeek } from '../../../shared/calendar/shown-week.utils';
import { WeekViewComponent } from '../../../shared/calendar/week-view/week-view.component';
import { WeekNavComponent } from '../../../shared/calendar/week-nav/week-nav.component';

/**
 * The calendar and the weekly timetable in one view. The dated week, with
 * every class's time, room, teacher and who is coming, filtered by room. A
 * click opens that date; the pencil edits the weekly class, and "New class"
 * adds one. Days no term covers show the weekly classes dashed, so the
 * timetable can be set up before the term exists; inactive classes are in a
 * folded list under the week. From 1024 px the whole week fits the width
 * (empty days narrower); on phones it shows one day at a time under a strip
 * of days. The school's events sit on their days too, in the room shown.
 */
@Component({
  selector: 'app-calendar-page',
  imports: [
    UI,
    RouterLink,
    NgTemplateOutlet,
    HlmTabsImports,
    SessionBlockComponent,
    CalendarEventsComponent,
    WeekNavComponent,
    WeekViewComponent,
  ],
  templateUrl: './calendar.component.html',
  styleUrl: './calendar.component.scss',
})
export class CalendarComponent implements OnInit {
  private readonly datesApi = inject(SessionDatesApiService);
  private readonly classesApi = inject(ClassesApiService);
  private readonly setupApi = inject(SetupApiService);
  private readonly dialogs = inject(DialogService);
  private readonly router = inject(Router);
  private readonly language = inject(LanguageService);
  private readonly calendar = inject(CalendarService);
  private readonly managerEvents = inject(ManagerEventsService);

  protected readonly shown = shownWeek();
  /** The dated sessions of the week shown. */
  protected readonly week = loader(
    () => this.shown.start(),
    async (from) => ({
      from,
      sessions: (await this.datesApi.sessions(from, addDays(from, 6))).data,
    }),
    { keep: true },
  );
  /** The weekly classes, and what the class form needs. */
  protected readonly setup = loader(
    () => true,
    async () => {
      const [classes, disciplines, rooms, terms] = await Promise.all([
        this.classesApi.classes(),
        this.setupApi.disciplines(),
        this.setupApi.rooms(),
        this.setupApi.terms(),
      ]);
      return { classes, disciplines, rooms, terms };
    },
  );
  protected readonly failed = computed(() => this.week.failed() || this.setup.failed());
  /** Whether the week shown is still on its way, so its days are not taken for empty ones. */
  protected readonly waiting = computed(
    () => this.week.value()?.from !== this.shown.start() || !this.setup.value(),
  );
  private readonly sessions = computed(() => this.week.value()?.sessions ?? []);
  private readonly classes = computed(() => this.setup.value()?.classes ?? []);
  private readonly disciplines = computed(() => this.setup.value()?.disciplines ?? []);
  protected readonly rooms = computed(() => this.setup.value()?.rooms ?? []);
  private readonly terms = computed(() => this.setup.value()?.terms ?? []);
  /** ?room=<id> opens the calendar on that room's tab (from the room's card in School). */
  readonly room = input<string>();
  protected readonly roomFilter = signal<number | null>(null);
  protected readonly events = this.managerEvents.events;

  /** This week's event dates, in the room shown (events elsewhere only under all rooms). */
  private readonly weekEvents = computed(() => {
    const room = this.roomFilter();
    const shown = this.events().filter((e) => room === null || e.room?.id === room);
    return occurrences(shown, this.shown.start(), this.shown.end());
  });
  protected eventsOn(day: string) {
    return onDay(this.weekEvents(), day);
  }
  protected readonly hasEvents = (day: string) => this.eventsOn(day).length > 0;

  /** The room filter as a tab: "all" or "room-<id>". */
  protected readonly roomTab = computed(() => {
    const room = this.roomFilter();
    return room === null ? 'all' : `room-${room}`;
  });

  protected readonly canAdd = computed(
    () => this.rooms().length > 0 && this.disciplines().some((d) => d.levels.length > 0),
  );

  protected readonly tint = disciplineTint;

  protected readonly days = computed<CalendarDay[]>(() =>
    this.calendar.week(this.shown.start(), this.sessions(), this.language.current(), {
      classes: this.classes(),
      terms: this.terms(),
      room: this.roomFilter(),
    }),
  );

  /** Some days of this week have no term, so their classes are shown without dates. */
  protected readonly outsideTerm = computed(
    () => !!this.setup.value() && this.days().some((d) => !d.inTerm),
  );

  /** The first term to start after the first day of this week that has none. */
  protected readonly nextTerm = computed(() => {
    const without = this.outsideTerm() && this.days().find((d) => !d.inTerm);
    if (!without) return undefined;
    const later = this.terms().filter((t) => t.starts_on > without.date);
    const next = later.sort((a, b) => a.starts_on.localeCompare(b.starts_on))[0];
    return (
      next && {
        ...next,
        day: formatDate(next.starts_on, this.language.current()),
        // Its first week may be the one on screen.
        elsewhere: next.starts_on > this.shown.end(),
      }
    );
  });

  protected readonly inactive = computed(() => {
    const room = this.roomFilter();
    return this.classes()
      .filter((c) => !c.active && (room === null || c.room_id === room))
      .sort((a, b) => a.weekday - b.weekday || a.starts_at.localeCompare(b.starts_at));
  });

  /** The class whose pencil was clicked before the weekly classes came: its form opens when they do. */
  private readonly early = signal<number | null>(null);

  constructor() {
    effect(() => {
      const id = this.early();
      if (id === null || !this.setup.value()) return;
      this.early.set(null);
      void this.edit(id);
    });
  }

  ngOnInit(): void {
    const room = Number(this.room());
    if (room > 0) this.roomFilter.set(room);
    // Events are a bonus here: the calendar works without them.
    this.managerEvents.load().catch(() => undefined);
  }

  protected async reload(): Promise<void> {
    await Promise.all([this.setup.reload(), this.week.reload()]);
  }

  protected pickRoom(tab: string): void {
    const room = tab.startsWith('room-') ? Number(tab.slice(5)) : null;
    if (room === this.roomFilter()) return;
    this.roomFilter.set(room);
    // So that coming back to the calendar finds the same room.
    void this.router.navigate([], {
      queryParams: { room },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  private readonly weekdayNames = computed(() => weekdayNames(this.language.current(), 'short'));

  protected weekdayName(weekday: number): string {
    return this.weekdayNames()[weekday - 1];
  }

  /** Its teachers' accounts, or the name typed for one without. */
  protected teacherNames(c: DanceClass): string {
    return c.teachers?.map((t) => t.name).join(', ') || (c.teacher_name ?? '');
  }

  protected end(c: DanceClass): string {
    return addMinutes(c.starts_at, c.duration_minutes);
  }

  async add(weekday?: number): Promise<void> {
    await this.open({
      defaults: {
        weekday: weekday ?? 1,
        room_id: this.roomFilter() ?? undefined,
        from: this.shown.start(),
      },
    });
  }

  /** The weekly class behind a date or a dashed block. */
  async edit(classId: number): Promise<void> {
    if (!this.setup.value()) {
      this.early.set(classId);
      return;
    }
    const danceClass = this.classes().find((c) => c.id === classId);
    if (danceClass) await this.open({ danceClass });
  }

  private async open(extra: Partial<ClassDialogData>): Promise<void> {
    const data: ClassDialogData = {
      disciplines: this.disciplines(),
      rooms: this.rooms(),
      ...extra,
    };
    if (await this.dialogs.open<boolean>(ClassDialogComponent, data, 'lg')) {
      await this.reload();
    }
  }
}
