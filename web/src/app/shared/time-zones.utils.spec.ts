import {
  currentZoneName,
  deviceTimeZone,
  sameMomentIn,
  timeZones,
  zoneLabel,
} from './time-zones.utils';

describe('time zones', () => {
  afterEach(() => vi.restoreAllMocks());

  it('gives the name in use today for an old one, and leaves the rest', () => {
    expect(currentZoneName('Asia/Calcutta')).toBe('Asia/Kolkata');
    expect(currentZoneName('Europe/Madrid')).toBe('Europe/Madrid');
  });

  it('knows the zone of this device by its name today', () => {
    vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions').mockReturnValue({
      timeZone: 'Europe/Kiev',
    } as Intl.ResolvedDateTimeFormatOptions);
    expect(deviceTimeZone()).toBe('Europe/Kyiv');
  });

  it('lists each zone once, in order, with the one already chosen', () => {
    vi.spyOn(Intl, 'supportedValuesOf').mockReturnValue([
      'America/Buenos_Aires',
      'America/Argentina/Buenos_Aires',
      'America/Adak',
    ]);
    expect(timeZones('UTC')).toEqual(['America/Adak', 'America/Argentina/Buenos_Aires', 'UTC']);
    expect(timeZones('America/Adak')).toHaveLength(2);
  });

  it('writes a zone without its underscores', () => {
    expect(zoneLabel('America/New_York')).toBe('America/New York');
  });

  it('says what the clocks of another zone show at the same moment', () => {
    expect(sameMomentIn('19:00', 'Europe/Madrid', 'America/New_York', 2027)).toBe('13:00');
    expect(sameMomentIn('19:00', 'Europe/Madrid', 'Asia/Kolkata', 2027)).toBe('23:30');
    expect(sameMomentIn('19:00', 'Europe/Madrid', 'Asia/Tokyo', 2027)).toBe('03:00');
    expect(sameMomentIn('19:00', 'Europe/Madrid', 'Europe/Paris', 2027)).toBe('19:00');
    // The same in winter only: Lagos has no summer time.
    expect(sameMomentIn('19:00', 'Europe/Madrid', 'Africa/Lagos', 2027)).toBe('18:00');
  });
});
