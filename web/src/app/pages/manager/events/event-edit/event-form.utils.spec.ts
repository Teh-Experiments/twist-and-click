import { eventDate, schoolEvent } from '../../../../../testing/events.fixtures';
import {
  changesIn,
  emptyDate,
  formOf,
  inputOf,
  previewOf,
  savedKey,
  endsThatNight,
} from './event-form.utils';

describe('event form', () => {
  it('says when students can see it, and when some were emailed', () => {
    expect(savedKey(true, 0)).toBe('events.form.published');
    expect(savedKey(true, 3)).toBe('events.form.publishedTold');
    expect(savedKey(false, 3)).toBe('events.form.savedTold');
    expect(savedKey(false, null)).toBe('common.saved');
  });

  it('starts a new event in the first room, or outside when there are no rooms', () => {
    expect(formOf(null, 3)).toMatchObject({ place: 'room', room_id: 3, kind: 'social', dates: [] });
    expect(formOf(null, null)).toMatchObject({ place: 'outside', room_id: null });
  });

  it('fills the form from an event and sends it back the same', () => {
    const e = schoolEvent({
      link: { url: 'https://forms.example/x', label: 'tickets' },
      extra: { url: 'https://ex.am/t.pdf', label: 'Timetable' },
      dates: [
        eventDate({ id: 4, note: 'DJ' }),
        eventDate({ id: 5, starts_at: null, ends_at: null }),
      ],
    });
    const f = formOf(e, 9);
    expect(f).toMatchObject({ place: 'room', room_id: 1, link_label: 'tickets', notify: false });
    const input = inputOf(f, 'published');
    expect(input).toMatchObject({
      name: 'Friday social',
      state: 'published',
      tagline: 'Dance till late',
      description: null,
      room_id: 1,
      venue: null,
      link_url: 'https://forms.example/x',
      link_label: 'tickets',
      extra_label: 'Timetable',
    });
    expect(input.dates).toEqual([
      {
        id: 4,
        starts_on: '2026-12-18',
        ends_on: null,
        starts_at: '20:00',
        ends_at: '22:30',
        note: 'DJ',
        cancelled: false,
      },
      {
        id: 5,
        starts_on: '2026-12-18',
        ends_on: null,
        starts_at: null,
        ends_at: null,
        note: null,
        cancelled: false,
      },
    ]);
  });

  it('sends an outside place without a room, and no labels without links', () => {
    const f = {
      ...formOf(schoolEvent({ room: null, venue: 'La Sala' }), null),
      address: ' Calle 1 ',
      extra_label: 'Orphan',
      dates: [{ ...emptyDate('2026-12-18'), ends_at: '23:00' }],
    };
    expect(f.place).toBe('outside');
    const input = inputOf(f, 'draft');
    expect(input).toMatchObject({
      room_id: null,
      venue: 'La Sala',
      address: 'Calle 1',
      link_url: null,
      link_label: null,
      extra_url: null,
      extra_label: null,
    });
    // No end time without a start time.
    expect(input.dates[0].ends_at).toBeNull();
  });

  it('shows the form as students would see the event', () => {
    const f = {
      ...formOf(null, 1),
      name: 'Workshop',
      link_url: 'https://forms.example/y',
      extra_url: 'https://ex.am/z',
      dates: [
        emptyDate('2026-12-20'),
        { ...emptyDate('2026-12-10'), ends_on: '2026-12-12' },
        emptyDate('2026-1'),
      ],
    };
    const p = previewOf(f, 'draft', [{ id: 1, name: 'Sala 1' }], 'data:x', '2026-12-14');
    expect(p.room).toEqual({ id: 1, name: 'Sala 1' });
    expect(p.link).toEqual({ url: 'https://forms.example/y', label: 'sign_up' });
    expect(p.extra).toEqual({ url: 'https://ex.am/z', label: '' });
    expect(p.poster_url).toBe('data:x');
    expect(p.dates.map((d) => [d.id, d.starts_on])).toEqual([
      [-2, '2026-12-10'],
      [-1, '2026-12-20'],
    ]);
    expect(p.next?.starts_on).toBe('2026-12-20');
    expect(p.last_day).toBe('2026-12-20');
    expect(p.past).toBe(false);

    const old = previewOf(
      { ...f, place: 'outside', dates: [emptyDate('2026-12-01')] },
      'published',
      [],
      null,
      '2026-12-14',
    );
    expect(old).toMatchObject({ room: null, past: true, next: null });
    expect(previewOf({ ...f, dates: [] }, 'draft', [], null, '2026-12-14')).toMatchObject({
      last_day: null,
      past: false,
    });
  });

  it('finds what was changed, with the extra link and its text together', () => {
    const saved = schoolEvent({ extra: { url: 'https://ex.am/t.pdf', label: 'Timetable' } });
    const f = formOf(saved, null);
    expect(changesIn(f, 'published', saved)).toEqual({ notify: false });
    expect(changesIn({ ...f, notify: true }, 'cancelled', saved)).toEqual({
      state: 'cancelled',
      notify: true,
    });
    expect(changesIn({ ...f, price: '5 €', extra_label: 'Plan' }, 'published', saved)).toEqual({
      price: '5 €',
      extra_url: 'https://ex.am/t.pdf',
      extra_label: 'Plan',
      notify: false,
    });
  });

  it('takes an end before the start as the next morning, up to twelve hours later', () => {
    const night = (starts_at: string, ends_at: string, ends_on = '') =>
      endsThatNight({ starts_at, ends_at, ends_on });
    expect(night('22:00', '02:00')).toBe(true);
    expect(night('20:00', '08:00')).toBe(true);
    expect(night('20:00', '08:01')).toBe(false);
    expect(night('20:00', '18:00')).toBe(false);
    expect(night('20:00', '20:00')).toBe(false);
    expect(night('20:00', '18:00', '2026-12-06')).toBe(true);
    expect(night('18:00', '20:00')).toBe(true);
    expect(night('', '')).toBe(true);
  });
});
