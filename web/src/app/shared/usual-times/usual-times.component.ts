import { Component, computed, input } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { TranslatePipe } from '@ngx-translate/core';
import { ClassSession } from '../../core/school.model';

/**
 * Says that a date has another time or room than its weekly class, and what
 * the usual ones are: "Only this day. Usually 19:00–20:00 · Big room", and
 * who teaches it when it is someone else. Only what is different is named; a
 * date like every other shows nothing.
 */
@Component({
  selector: 'app-usual-times',
  imports: [NgIcon, TranslatePipe],
  host: { class: 'flex flex-col empty:hidden' },
  templateUrl: './usual-times.component.html',
  styleUrl: './usual-times.component.scss',
})
export class UsualTimesComponent {
  readonly session =
    input.required<Pick<ClassSession, 'start' | 'end' | 'usual' | 'own_teachers' | 'class'>>();
  /** Whether to name someone else who teaches it. */
  readonly who = input(true);

  protected readonly teacher = computed(() => {
    const s = this.session();
    return this.who() && s.own_teachers ? s.class.teacher_name : null;
  });

  protected readonly usual = computed(() => {
    const s = this.session();
    if (!s.usual) return null;
    const parts: string[] = [];
    if (s.usual.start !== s.start || s.usual.end !== s.end)
      parts.push(`${s.usual.start}–${s.usual.end}`);
    if (s.usual.room.id !== s.class.room.id) parts.push(s.usual.room.name);
    return parts.join(' · ');
  });
}
