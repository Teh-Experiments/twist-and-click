import { TestBed } from '@angular/core/testing';
import { TermWrapUp } from '../../../core/models/engagement.model';
import { wrapUp } from '../../../../testing/fixtures';
import { provideTestApp } from '../../../../testing/providers';
import { TermCardService } from './term-card.service';

describe('TermCardService', () => {
  const texts = (w: TermWrapUp) => {
    TestBed.configureTestingModule({ providers: [provideTestApp()] });
    return TestBed.inject(TermCardService).texts(w, 'en');
  };

  it('says the term in the student’s words', () => {
    const t = texts(wrapUp());
    expect(t.school).toBe('Swing Lab');
    expect(t.eyebrow).toBe('wrapUp.eyebrow');
    expect(t.hero).toBe('4');
    expect(t.heroLabel).toBe('wrapUp.danced.other');
    expect(t.tiles.map((x) => x.value)).toEqual(['4 h', 'Lindy hop', 'wrapUp.weeks.other', '1']);
    expect(t.tiles[3].label).toBe('wrapUp.badges.one');
    expect(t.note).toBe('wrapUp.goalReached.other');
  });

  it('fills in with open spots when there is no style or badge, and no goal', () => {
    TestBed.resetTestingModule();
    const t = texts(
      wrapUp({
        term: { ...wrapUp().term, finished: false },
        top_style: null,
        badges: [],
        goal: null,
      }),
    );
    expect(t.eyebrow).toBe('wrapUp.eyebrowSoFar');
    expect(t.tiles[1]).toEqual({ value: '1', label: 'wrapUp.spots' });
    expect(t.tiles[3]).toEqual({ value: '1', label: 'wrapUp.spots' });
    expect(t.note).toBeNull();
    TestBed.resetTestingModule();
    expect(texts(wrapUp({ goal: { classes: 9, reached: false } })).note).toBe('wrapUp.goal.other');
  });
});
