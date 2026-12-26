import { eventDate, schoolEvent } from '../../../testing/events.fixtures';
import { eventIcs } from './event-ics.utils';

describe('eventIcs', () => {
  it('writes each date still on, in the school time zone', () => {
    const ics = eventIcs(
      schoolEvent({
        name: 'Swing, night',
        link: { url: 'https://tickets.example/x', label: 'tickets' },
        dates: [
          eventDate({ id: 1, ends_at: '00:30', note: 'DJ; live' }),
          eventDate({ id: 2, starts_on: '2027-01-15', cancelled: true }),
          eventDate({ id: 3, starts_on: '2027-04-23', ends_on: '2027-04-25', starts_at: null }),
          eventDate({ id: 5, starts_on: '2026-12-17' }),
          eventDate({ id: 4, starts_on: '2027-05-01', ends_at: null }),
        ],
      }),
      'Europe/Madrid',
      'school.example',
      '2026-12-18',
    );
    const lines = ics.split('\r\n');
    expect(lines[0]).toBe('BEGIN:VCALENDAR');
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
    expect(lines).toContain('UID:event-date-1@school.example');
    expect(lines).toContain('DTSTART;TZID=Europe/Madrid:20261218T200000');
    expect(lines).toContain('DTEND;TZID=Europe/Madrid:20261219T003000');
    expect(lines).toContain('SUMMARY:Swing\\, night · DJ\\; live');
    expect(lines).toContain('LOCATION:Main room');
    expect(lines).toContain('URL:https://tickets.example/x');
    expect(ics).not.toContain('event-date-2@');
    // Over already.
    expect(ics).not.toContain('event-date-5@');
    expect(lines).toContain('DTSTART;VALUE=DATE:20270423');
    expect(lines).toContain('DTEND;VALUE=DATE:20270426');
    expect(lines).toContain('DTEND;TZID=Europe/Madrid:20270501T200000');
  });

  it('puts an outside place, or none', () => {
    const outside = eventIcs(
      schoolEvent({ room: null, venue: 'La Sala', address: 'Calle Mayor 1\nMadrid' }),
      'UTC',
      'h',
      '2026-01-01',
    );
    expect(outside).toContain('LOCATION:La Sala\\, Calle Mayor 1\\nMadrid');
    expect(eventIcs(schoolEvent({ room: null }), 'UTC', 'h', '2026-01-01')).not.toContain(
      'LOCATION',
    );
  });
});
