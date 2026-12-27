import { TestBed } from '@angular/core/testing';
import { BadgesApiService } from '../../core/badges-api.service';
import { SchoolBadge } from '../../core/models/achievements.model';
import {
  formDialogs,
  mockDialogs,
  mockNotify,
  mockService,
  provideTestApp,
} from '../../../testing/providers';
import { GiveBadgeService } from './give-badge.service';

const badge = (id: number, icon: string): SchoolBadge => ({
  id,
  name: `Badge ${id}`,
  description: null,
  icon,
  tone: 'sky',
  awards_count: 0,
  awards: [],
});

describe('GiveBadgeService', () => {
  function setUp(badges: SchoolBadge[], dialogs = mockDialogs()) {
    const api = mockService(BadgesApiService, {
      list: {
        badges,
        figures: { enabled: true, students: 0, earned_lately: 0, on_a_run: 0 },
        icons: [],
        tones: [],
      },
      award: { awarded: 1 },
    });
    const notify = mockNotify();
    TestBed.configureTestingModule({
      providers: [provideTestApp(), api.provider, notify.provider, dialogs.provider],
    });
    return {
      service: TestBed.inject(GiveBadgeService),
      api: api.mock,
      notify: notify.mock,
      dialogs: dialogs.mock,
    };
  }

  it('gives the student the badge chosen, with the note', async () => {
    const { service, api, notify, dialogs } = setUp(
      [badge(3, 'heart'), badge(4, 'from-a-newer-version')],
      formDialogs({ badge_id: 4, note: 'Thank you' }),
    );
    expect(await service.give(5, 'Ana')).toBe(true);
    expect(dialogs.open.mock.calls[0][1].title).toBe('badges.manage.giveName');
    const options = dialogs.open.mock.calls[0][1].fields[0].options;
    expect(options.map((o: { value: number }) => o.value)).toEqual([3, 4]);
    expect(options[1].icon).toBe('iconoirStar');
    expect(api.award).toHaveBeenCalledWith(4, { student_ids: [5], note: 'Thank you' });
    expect(notify.success).toHaveBeenCalledWith('badges.manage.given');
  });

  it('gives nothing when the dialog is closed', async () => {
    const { service, api, notify } = setUp([badge(3, 'heart')], formDialogs(undefined));
    expect(await service.give(5)).toBe(false);
    expect(api.award).not.toHaveBeenCalled();
    expect(notify.success).not.toHaveBeenCalled();
  });

  it('says to make a badge first, or that the list could not load', async () => {
    const { service, api, notify, dialogs } = setUp([]);
    expect(await service.give(5)).toBe(false);
    expect(notify.error).toHaveBeenCalledWith(null, 'badges.manage.noneYet');
    const down = new Error('down');
    api.list.mockRejectedValue(down);
    expect(await service.give(5)).toBe(false);
    expect(notify.error).toHaveBeenLastCalledWith(down);
    expect(dialogs.open).not.toHaveBeenCalled();
  });
});
