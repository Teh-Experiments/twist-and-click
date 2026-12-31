import { linkify, mapLink } from './event-detail.utils';

describe('event page', () => {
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
