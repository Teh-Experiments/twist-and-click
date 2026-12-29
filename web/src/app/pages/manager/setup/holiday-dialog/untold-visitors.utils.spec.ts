import { untoldVisitors } from './untold-visitors.utils';

describe('untoldVisitors', () => {
  const preview = { sessions: [], restored: [], students: 0, teachers: 0, mail_configured: true };

  it('names each visitor with their day', () => {
    const visitors = [
      { name: 'Ana', date: '2027-01-12' },
      { name: 'Leo', date: '2027-01-13' },
    ];
    expect(untoldVisitors({ ...preview, visitors }, 'en')).toBe(
      'Ana (Tue, Jan 12), Leo (Wed, Jan 13)',
    );
  });

  it('says nothing without visitors, or without knowing', () => {
    expect(untoldVisitors({ ...preview, visitors: [] }, 'en')).toBe('');
    expect(untoldVisitors(null, 'en')).toBe('');
  });
});
