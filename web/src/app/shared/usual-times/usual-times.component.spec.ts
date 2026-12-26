import { TestBed } from '@angular/core/testing';
import { TranslateService } from '@ngx-translate/core';
import { ClassSession, UsualTimes } from '../../core/school.model';
import { session } from '../../../testing/fixtures';
import { provideTestApp, textOf } from '../../../testing/providers';
import { UsualTimesComponent } from './usual-times.component';

describe('UsualTimesComponent', () => {
  const usual: UsualTimes = {
    start: '19:00',
    end: '20:00',
    duration_minutes: 60,
    room: { id: 4, name: 'Big room' },
  };

  function render(over: Partial<ClassSession>, who = true) {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [UsualTimesComponent],
      providers: [provideTestApp()],
    });
    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('es', {
      session: { onlyThisDay: 'Usually: {{usual}}', teachers: { onlyThisDay: 'With {{name}}' } },
    });
    translate.use('es');
    const fixture = TestBed.createComponent(UsualTimesComponent);
    fixture.componentRef.setInput('session', session(over));
    fixture.componentRef.setInput('who', who);
    fixture.detectChanges();
    return textOf(fixture.nativeElement).trim();
  }

  it('names only what is different from every week', () => {
    const elsewhere = { id: 5, name: 'Small room' };
    const moved = { ...session().class, room: elsewhere };
    expect(render({ usual, start: '20:15', end: '21:15', class: moved })).toBe(
      'Usually: 19:00–20:00 · Big room',
    );
    expect(render({ usual, class: moved })).toBe('Usually: Big room');
    expect(render({ usual, end: '20:30' })).toBe('Usually: 19:00–20:00');
  });

  it('names who teaches it, when it is someone else', () => {
    const own = {
      own_teachers: { usual: 'Lucía', guest: null },
      class: { ...session().class, teacher_name: 'Marc' },
    };
    expect(render(own)).toBe('With Marc');
    expect(render(own, false)).toBe('');
  });

  it('is empty for a date like every other', () => {
    expect(render({ usual: null })).toBe('');
    expect(render({})).toBe('');
  });
});
