import { eventDate, schoolEvent } from '../../../testing/events.fixtures';
import {
  eventDateLabel,
  lastDayOf,
  linkify,
  managerGroups,
  mapLink,
  moreDates,
  nextDates,
  occurrences,
  onDay,
  studentGroups,
} from './event-dates.utils';

describe('event dates', () => {
  it('names a day with its times, a run of days, or a day without times', () => {
    expect(eventDateLabel(eventDate(), 'en')).toBe('Fri, Dec 18 · 20:00–22:30');
    expect(eventDateLabel(eventDate({ ends_at: null }), 'en')).toBe('Fri, Dec 18 · 20:00');
    expect(
      eventDateLabel(
        eventDate({ starts_on: '2027-04-23', ends_on: '2027-04-25', starts_at: null }),
        'en',
      ),
    ).toBe('Apr 23 – Apr 25, 2027');
    expect(eventDateLabel(eventDate({ starts_at: null }), 'es')).toBe('vie, 18 dic');
  });

  it('knows the last day of a date', () => {
    expect(lastDayOf(eventDate())).toBe('2026-12-18');
    expect(lastDayOf(eventDate({ ends_on: '2026-12-20' }))).toBe('2026-12-20');
  });

  it('counts the dates to come after the next one', () => {
    const dates = [
      eventDate({ id: 1, starts_on: '2026-12-01' }),
      eventDate({ id: 2, starts_on: '2026-12-18' }),
      eventDate({ id: 3, starts_on: '2027-01-15' }),
      eventDate({ id: 4, starts_on: '2027-02-15', cancelled: true }),
      eventDate({ id: 5, starts_on: '2027-03-15' }),
    ];
    const e = schoolEvent({ dates, next: dates[1] });
    expect(moreDates(e, '2026-12-14')).toBe(2);
  });

  it('lists the dates touching some days in order, cancelled ones marked', () => {
    const a = schoolEvent({
      id: 1,
      dates: [
        eventDate({ id: 1, starts_on: '2026-12-18', starts_at: '21:00' }),
        eventDate({ id: 2, starts_on: '2027-01-30' }),
      ],
    });
    const b = schoolEvent({
      id: 2,
      state: 'cancelled',
      dates: [eventDate({ id: 3, starts_on: '2026-12-18', starts_at: '19:00' })],
    });
    const c = schoolEvent({
      id: 3,
      dates: [
        eventDate({ id: 4, starts_on: '2026-12-11', ends_on: '2026-12-13', starts_at: null }),
        eventDate({ id: 5, starts_on: '2026-12-12', starts_at: null }),
      ],
    });
    const list = occurrences([a, b, c], '2026-12-13', '2026-12-31');
    expect(list.map((o) => o.date.id)).toEqual([4, 3, 1]);
    expect(list[1].date.cancelled).toBe(true);
    expect(onDay(list, '2026-12-13').map((o) => o.date.id)).toEqual([4]);
    expect(onDay(list, '2026-12-18').map((o) => o.date.id)).toEqual([3, 1]);
  });

  it('keeps the next three dates of the coming month that still go ahead', () => {
    const e = schoolEvent({
      dates: [
        eventDate({ id: 1, starts_on: '2026-12-15', cancelled: true }),
        eventDate({ id: 2, starts_on: '2026-12-16' }),
        eventDate({ id: 3, starts_on: '2026-12-17' }),
        eventDate({ id: 4, starts_on: '2026-12-18' }),
        eventDate({ id: 5, starts_on: '2026-12-19' }),
        eventDate({ id: 6, starts_on: '2027-03-01' }),
      ],
    });
    expect(nextDates([e], '2026-12-14').map((o) => o.date.id)).toEqual([2, 3, 4]);
    expect(nextDates([e], '2026-12-14', 3, 5).map((o) => o.date.id)).toEqual([2]);
  });

  it("groups the students' events: coming up, to be announced, past", () => {
    const later = schoolEvent({ id: 1, next: eventDate({ starts_on: '2027-01-10' }) });
    const sooner = schoolEvent({
      id: 2,
      next: null,
      dates: [eventDate({ starts_on: '2026-12-20' })],
    });
    const tba = schoolEvent({ id: 3, dates: [] });
    const old = schoolEvent({ id: 4, past: true, last_day: '2026-11-01' });
    const older = schoolEvent({ id: 5, past: true, last_day: null });
    const groups = studentGroups([later, sooner, tba, old, older]);
    expect(groups.upcoming.map((e) => e.id)).toEqual([2, 1]);
    expect(groups.tba.map((e) => e.id)).toEqual([3]);
    expect(groups.past.map((e) => e.id)).toEqual([4, 5]);
  });

  it("puts drafts apart on the managers' list", () => {
    const groups = managerGroups([
      schoolEvent({ id: 1 }),
      schoolEvent({ id: 2, state: 'draft' }),
      schoolEvent({ id: 3, state: 'draft', dates: [] }),
    ]);
    expect(groups.upcoming.map((e) => e.id)).toEqual([1]);
    expect(groups.tba).toEqual([]);
    expect(groups.drafts.map((e) => e.id)).toEqual([2, 3]);
  });

  it("links the school's map, or searches the address", () => {
    expect(mapLink({ map_url: 'https://maps.example/x', address: 'a', venue: null })).toBe(
      'https://maps.example/x',
    );
    expect(mapLink({ map_url: null, address: 'Calle Mayor 1', venue: 'La Sala' })).toBe(
      'https://www.openstreetmap.org/search?query=La%20Sala%2C%20Calle%20Mayor%201',
    );
    expect(mapLink({ map_url: null, address: null, venue: 'La Sala' })).toBeNull();
  });

  it('turns web addresses into links, leaving the end of a sentence out', () => {
    expect(linkify('Timetable: https://ex.am/ple.pdf. See you!')).toEqual([
      { text: 'Timetable: ' },
      { text: 'https://ex.am/ple.pdf', url: 'https://ex.am/ple.pdf' },
      { text: '. See you!' },
    ]);
    expect(linkify('http://a.b')).toEqual([{ text: 'http://a.b', url: 'http://a.b' }]);
    expect(linkify('plain')).toEqual([{ text: 'plain' }]);
  });
});
