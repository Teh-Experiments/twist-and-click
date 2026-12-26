import { TestBed } from '@angular/core/testing';
import { Challenge } from '../../../core/models/engagement.model';
import { SchoolClockService } from '../../../core/school-clock.service';
import { StudentApiService } from '../../../core/student-api.service';
import {
  mockService,
  provideTestApp,
  settle,
  textOf,
  StandIns,
} from '../../../../testing/providers';
import { ChallengeCardsComponent } from './challenge-cards.component';

describe('ChallengeCardsComponent', () => {
  const base: Challenge = {
    id: 1,
    title: 'January together',
    target: 100,
    starts_on: '2027-01-01',
    ends_on: '2027-01-31',
    class: null,
    total: 64,
    people: 30,
    mine: 4,
    state: 'running',
  };

  async function render(challenges: StandIns<StudentApiService>['challenges']) {
    const api = mockService(StudentApiService, { challenges });
    TestBed.configureTestingModule({
      imports: [ChallengeCardsComponent],
      providers: [provideTestApp(), api.provider],
    });
    TestBed.inject(SchoolClockService).now.set(Date.parse('2027-01-25T12:00:00Z'));
    const fixture = TestBed.createComponent(ChallengeCardsComponent);
    fixture.detectChanges();
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    return [...el.querySelectorAll<HTMLElement>('[data-testid=challenge-card]')];
  }

  it('shows how far everyone got and their own part', async () => {
    const cards = await render(
      vi.fn().mockResolvedValue({
        data: [
          base,
          { ...base, id: 2, mine: 0, state: 'upcoming', class: { id: 3, name: 'Balboa' } },
          { ...base, id: 3, total: 120, state: 'ended' },
          { ...base, id: 4, total: 120, mine: 0 },
        ],
      }),
    );
    expect(textOf(cards[0])).toContain('challenges.ofSchool');
    expect(textOf(cards[0])).toContain('64');
    expect(textOf(cards[0])).toContain('challenges.mine');
    expect(textOf(cards[0])).toContain('challenges.daysLeft.other');
    expect(textOf(cards[1])).toContain('challenges.startsOn');
    expect(textOf(cards[1])).toContain('challenges.ofClass');
    expect(textOf(cards[1])).toContain('challenges.how');
    expect(textOf(cards[2])).toContain('challenges.endedOn');
    expect(textOf(cards[2])).toContain('challenges.reached');
    expect(textOf(cards[2])).toContain('challenges.mine');
    expect(textOf(cards[3])).not.toContain('challenges.mine');
  });

  it('draws nothing when there is none or the list fails', async () => {
    expect(await render(vi.fn().mockRejectedValue(new Error('x')))).toEqual([]);
  });
});
