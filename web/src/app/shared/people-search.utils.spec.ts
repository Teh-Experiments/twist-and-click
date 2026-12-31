import { searchPeople } from './people-search.utils';

describe('searchPeople', () => {
  const people = [
    { name: 'Álvaro Ruiz', email: 'al@example.com', phone: '600 123 456' },
    { name: 'Bea Gil', email: 'bea_100%@example.com', phone: null },
  ];
  const found = (typed: string) => searchPeople(people, typed).map((p) => p.name);

  it('finds someone by name, email or phone, accents aside', () => {
    expect(found(' ALVARO ')).toEqual(['Álvaro Ruiz']);
    expect(found('123')).toEqual(['Álvaro Ruiz']);
    expect(found('_100%')).toEqual(['Bea Gil']);
    expect(found('')).toEqual(['Álvaro Ruiz', 'Bea Gil']);
    expect(found('nobody')).toEqual([]);
  });

  it('does not find a name that runs on into the email', () => {
    expect(found('ruizal')).toEqual([]);
  });
});
