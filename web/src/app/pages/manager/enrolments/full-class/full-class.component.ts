import { Component, computed, input } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { ClassWithCounts } from '../../../../core/school.model';
import { isFull, placesText } from './full-class.utils';

/** While choosing a class for a student: that it is full, by how many it is over, and that they can still go in. */
@Component({
  selector: 'app-full-class',
  imports: [TranslatePipe],
  templateUrl: './full-class.component.html',
  styleUrl: './full-class.component.scss',
})
export class FullClassComponent {
  readonly danceClass = input<ClassWithCounts>();

  protected readonly text = computed(() => {
    const c = this.danceClass();
    return c && isFull(c) ? placesText(c) : null;
  });
}
