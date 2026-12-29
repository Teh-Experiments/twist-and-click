import { TestBed } from '@angular/core/testing';
import { provideTestApp, textOf } from '../../../../testing/providers';
import { notes, recap } from '../../../../testing/recaps.fixtures';
import { Recap } from '../../../core/models/recap.model';
import { RecapCardComponent } from './recap-card.component';

describe('RecapCardComponent', () => {
  function render(value: Recap, fresh = false) {
    TestBed.configureTestingModule({
      imports: [RecapCardComponent],
      providers: [provideTestApp()],
    });
    const fixture = TestBed.createComponent(RecapCardComponent);
    fixture.componentRef.setInput('recap', value);
    fixture.componentRef.setInput('link', '/student/recaps/5');
    fixture.componentRef.setInput('fresh', fresh);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('shows the still, the length, the class, the date, who added it and the note', () => {
    const el = render(recap({ missed: true }), true);
    const text = textOf(el);
    expect(el.querySelector('a')!.getAttribute('href')).toBe('/student/recaps/5');
    expect(el.querySelector('img')!.getAttribute('src')).toBe('api/recaps/5/poster?v=abc');
    for (const part of ['2:05', 'Lindy Hop · Beginners', '15 de diciembre', 'Marta', 'Swingout'])
      expect(text).toContain(part);
    expect(text).toContain('recaps.new');
    expect(text).toContain('recaps.missed');
  });

  it('does without what is not there', () => {
    const el = render(
      recap({ poster_url: null, duration_seconds: null, author: null, note: null }),
    );
    expect(el.querySelector('img')).toBeNull();
    expect(textOf(el)).not.toContain('recaps.');
  });

  it('has a sheet of notes in place of the picture when there is no video', () => {
    const el = render(notes());
    expect(el.querySelector('[data-testid="only-notes"]')).not.toBeNull();
    expect(el.querySelector('img')).toBeNull();
    expect(textOf(el)).toContain('Swingout from closed');
    TestBed.resetTestingModule();
    expect(render(recap()).querySelector('[data-testid="only-notes"]')).toBeNull();
  });

  it('says that its class was cancelled', () => {
    const el = render(notes({ cancelled: true, missed: true }));
    expect(textOf(el)).toContain('calendar.cancelled');
    // Nobody misses a class that was not held.
    expect(textOf(el)).not.toContain('recaps.missed');
    TestBed.resetTestingModule();
    expect(textOf(render(notes()))).not.toContain('calendar.cancelled');
  });
});
