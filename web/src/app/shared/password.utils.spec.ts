import { unmetPasswordRules } from './password.utils';

describe('password rules', () => {
  it('lists every rule an empty value misses', () => {
    expect(unmetPasswordRules('')).toEqual([
      'length',
      'lowercase',
      'uppercase',
      'number',
      'symbol',
    ]);
  });

  it.each([
    ['Ab1!xyz', ['length']],
    ['abcdef1!', ['uppercase']],
    ['ABCDEF1!', ['lowercase']],
    ['Abcdefg!', ['number']],
    ['Abcdefg1', ['symbol']],
    ['Ab1!' + 'x'.repeat(125), ['length']],
  ])('finds what %s misses', (value, unmet) => {
    expect(unmetPasswordRules(value)).toEqual(unmet);
  });

  it('accepts accents, spaces as symbols and up to 128 characters', () => {
    expect(unmetPasswordRules('Señora bailón 7')).toEqual([]);
    expect(unmetPasswordRules('Ab1!' + 'x'.repeat(124))).toEqual([]);
  });
});
