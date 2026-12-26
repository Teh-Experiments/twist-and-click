import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { applyEach, form, maxLength, required, validate } from '@angular/forms/signals';
import { Router } from '@angular/router';
import { EventsApiService } from '../../../../core/events-api.service';
import { ManagerEventsService } from '../../../../core/manager-events.service';
import { EventConflict, EventState, SchoolEvent } from '../../../../core/models/event.model';
import { NotifyService } from '../../../../core/notify.service';
import { SetupApiService } from '../../../../core/setup-api.service';
import { SchoolClockService } from '../../../../core/school-clock.service';
import { Room } from '../../../../core/school.model';
import { confirm } from '../../../../shared/confirm-dialog/confirm-dialog.component';
import { addDays } from '../../../../shared/dates.utils';
import { DialogService } from '../../../../shared/dialog.service';
import { EventCardComponent } from '../../../../shared/events/event-card/event-card.component';
import { EVENT_KINDS } from '../../../../shared/events/event-kinds.config';
import { FORM } from '../../../../shared/form.imports';
import { focusFirstError, sendFormOrNotify } from '../../../../shared/forms/form-errors.utils';
import { SelectOption } from '../../../../shared/forms/select/select.component';
import { keyedOptions } from '../../../../shared/forms/select/select.utils';
import { loader } from '../../../../shared/loader.utils';
import { UI } from '../../../../shared/ui.imports';
import { EventDatesEditorComponent } from './event-dates-editor/event-dates-editor.component';
import {
  EventForm,
  changesIn,
  emptyDate,
  endsThatNight,
  formOf,
  inputOf,
  previewOf,
  savedKey,
} from './event-form.utils';
import { EventPosterInputComponent } from './event-poster-input/event-poster-input.component';
import { repeatDates } from './repeat.utils';

/**
 * One event, for managers: a full page with the form on the left and the
 * card students will see on the right. Saved as a draft, published,
 * cancelled, duplicated or deleted from the bar at the bottom; publishing,
 * cancelling or moving dates can email the students when ticked.
 */
@Component({
  selector: 'app-event-edit',
  imports: [UI, FORM, EventCardComponent, EventDatesEditorComponent, EventPosterInputComponent],
  templateUrl: './event-edit.component.html',
  styleUrl: './event-edit.component.scss',
})
export class EventEditComponent {
  private readonly api = inject(EventsApiService);
  private readonly list = inject(ManagerEventsService);
  private readonly school = inject(SetupApiService);
  private readonly notify = inject(NotifyService);
  private readonly dialogs = inject(DialogService);
  private readonly router = inject(Router);
  protected readonly today = inject(SchoolClockService).today;

  /** From the route; none for a new event. */
  readonly id = input<string>();

  /** The event and the rooms, again when the address changes to another event (a copy, or Back). */
  protected readonly data = loader(
    () => this.id(),
    async (id) => {
      const [rooms, event] = await Promise.all([
        this.school.rooms(),
        id ? this.api.one(Number(id)) : null,
      ]);
      return { rooms, event: event?.data ?? null };
    },
  );
  protected readonly saved = signal<SchoolEvent | null>(null);
  protected readonly rooms = signal<Room[]>([]);
  protected readonly busy = signal(false);
  /** The state the next save gives the event, set by the button pressed. */
  protected readonly target = signal<EventState>('draft');
  /** undefined keeps the saved poster; null takes it away. */
  private readonly newPoster = signal<string | null | undefined>(undefined);
  protected readonly poster = computed(() => {
    const p = this.newPoster();
    return p === undefined ? (this.saved()?.poster_url ?? null) : p;
  });
  protected readonly conflicts = signal<EventConflict[]>([]);
  protected readonly state = computed<EventState>(() => this.saved()?.state ?? 'draft');

  protected readonly model = signal<EventForm>(formOf(null, null));
  protected readonly form = form(
    this.model,
    (p) => {
      required(p.name);
      maxLength(p.name, 120);
      required(p.kind);
      required(p.room_id, { when: ({ valueOf }) => valueOf(p.place) === 'room' });
      applyEach(p.dates, (d) => {
        required(d.starts_on);
        required(d.ends_at, { when: ({ valueOf }) => !!valueOf(d.starts_at) });
        validate(d.ends_at, ({ value, valueOf }) => {
          const times = {
            starts_at: valueOf(d.starts_at),
            ends_at: value(),
            ends_on: valueOf(d.ends_on),
          };
          return endsThatNight(times) ? null : { kind: 'endsThatNight' };
        });
      });
    },
    {
      submission: {
        action: (f) => sendFormOrNotify(f, this.notify, () => this.send()),
        onInvalid: focusFirstError,
      },
    },
  );

  protected readonly kinds: SelectOption[] = EVENT_KINDS.map((k) => ({
    value: k.kind,
    key: `events.kinds.${k.kind}`,
    icon: k.icon,
    tone: k.tone,
  }));
  protected readonly labels = keyedOptions(['sign_up', 'tickets', 'info'], 'events.link.');
  protected readonly roomOptions = computed(() =>
    this.rooms().map((r) => ({ value: r.id, label: r.name })),
  );
  protected readonly preview = computed(() =>
    previewOf(this.model(), this.state(), this.rooms(), this.poster(), this.today()),
  );

  /** The dates and room that the warnings depend on, as one value. */
  private readonly clashQuery = computed(() => {
    const m = this.model();
    const dates = m.dates
      .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d.starts_on) && !d.cancelled)
      .map((d) => ({
        starts_on: d.starts_on,
        ends_on: d.ends_on || null,
        starts_at: d.starts_at || null,
        ends_at: d.starts_at ? d.ends_at || null : null,
      }));
    return JSON.stringify({ room: m.place === 'room' ? m.room_id : null, dates });
  });

  constructor() {
    effect(() => {
      const data = this.data.value();
      if (data) untracked(() => this.show(data.event, data.rooms));
    });
    effect((onCleanup) => {
      const { room, dates } = JSON.parse(this.clashQuery());
      if (!dates.length) return this.conflicts.set([]);
      let current = true;
      const timer = setTimeout(
        () =>
          this.api.conflicts(room, dates, Number(this.id()) || undefined).then(
            // An answer about the dates or the room of before says nothing of these.
            (res) => current && this.conflicts.set(res.data),
            () => undefined,
          ),
        500,
      );
      onCleanup(() => {
        current = false;
        clearTimeout(timer);
      });
    });
  }

  private show(event: SchoolEvent | null, rooms: Room[]): void {
    this.rooms.set(rooms);
    this.saved.set(event);
    this.newPoster.set(undefined);
    this.model.set(formOf(event, rooms[0]?.id ?? null));
    this.form().reset();
  }

  protected setPoster(image: string | null): void {
    this.newPoster.set(image === null && !this.saved()?.poster_url ? undefined : image);
  }

  /** A new date a week after the last one, or today. */
  protected addDate(): void {
    this.model.update((m) => {
      const last = m.dates[m.dates.length - 1];
      const day = last?.starts_on ? addDays(last.starts_on, 7) : this.today();
      return {
        ...m,
        dates: [
          ...m.dates,
          { ...emptyDate(day), starts_at: last?.starts_at ?? '', ends_at: last?.ends_at ?? '' },
        ],
      };
    });
  }

  protected removeDate(index: number): void {
    this.model.update((m) => ({ ...m, dates: m.dates.filter((_, i) => i !== index) }));
  }

  /** The Repeat helper fills in ordinary dates, which can then be moved or taken away one by one. */
  protected async repeat(): Promise<void> {
    const added = await repeatDates(this.dialogs, this.today(), this.model().dates);
    if (!added) return;
    if (added.length) this.model.update((m) => ({ ...m, dates: [...m.dates, ...added] }));
    else this.notify.error(null, 'events.repeat.none');
  }

  /** Asks first: students see it cancelled at once, and may be emailed. */
  protected async cancelEvent(): Promise<void> {
    const { notify } = this.model();
    const sure = await confirm(this.dialogs, {
      title: 'events.form.cancelConfirm',
      message: notify ? 'events.form.cancelHelpTold' : 'events.form.cancelHelp',
      confirm: 'events.form.cancelEvent',
      dismiss: 'common.back',
      tone: 'danger',
    });
    if (!sure) return;
    this.busy.set(true);
    try {
      // Only that: what was changed on the form stays there, not saved.
      const res = await this.api.update(this.saved()!.id, { state: 'cancelled', notify });
      this.list.invalidate();
      this.saved.set(res.data);
      this.model.update((m) => ({ ...m, notify: false }));
      this.notify.success(savedKey(false, res.emailed), { n: res.emailed });
    } catch (err) {
      this.notify.error(err);
    } finally {
      this.busy.set(false);
    }
  }

  private async send(): Promise<void> {
    this.busy.set(true);
    try {
      const poster = this.newPoster();
      const picture = poster === undefined ? {} : { poster };
      const old = this.saved();
      const res = old
        ? await this.api.update(old.id, {
            ...changesIn(this.model(), this.target(), old),
            ...picture,
          })
        : await this.api.create({ ...inputOf(this.model(), this.target()), ...picture });
      this.list.invalidate();
      this.saved.set(res.data);
      this.newPoster.set(undefined);
      this.model.set(formOf(res.data, null));
      this.form().reset();
      const published = old?.state !== 'published' && res.data.state === 'published';
      this.notify.success(savedKey(published, res.emailed), { n: res.emailed });
      if (!old) await this.router.navigate(['/manager/events', res.data.id], { replaceUrl: true });
    } finally {
      this.busy.set(false);
    }
  }

  protected async duplicate(): Promise<void> {
    this.busy.set(true);
    try {
      const copy = await this.api.duplicate(this.saved()!.id);
      this.list.invalidate();
      this.notify.success('events.form.duplicated');
      // The copy opens as any other event.
      await this.router.navigate(['/manager/events', copy.data.id]);
    } catch (err) {
      this.notify.error(err);
    } finally {
      this.busy.set(false);
    }
  }

  protected async remove(): Promise<void> {
    const sure = await confirm(this.dialogs, {
      title: 'events.form.deleteConfirm',
      message: this.state() === 'draft' ? 'events.form.deleteDraftHelp' : 'events.form.deleteHelp',
      confirm: 'common.delete',
      tone: 'danger',
    });
    if (!sure) return;
    this.busy.set(true);
    try {
      await this.api.remove(this.saved()!.id);
      this.list.invalidate();
      this.notify.success('common.deleted');
      await this.router.navigateByUrl('/manager/events');
    } catch (err) {
      this.notify.error(err);
    } finally {
      this.busy.set(false);
    }
  }
}
