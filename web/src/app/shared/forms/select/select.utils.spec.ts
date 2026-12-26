import { LANGUAGES } from '../../../core/language.service';
import { keyedOptions, languageOptions, optionsFrom } from './select.utils';

describe('select utils', () => {
  it('builds options from records', () => {
    expect(
      optionsFrom(
        [{ id: 1, name: 'Spring' }],
        (t) => t.id,
        (t) => t.name,
      ),
    ).toEqual([{ value: 1, label: 'Spring' }]);
  });

  it('builds the languages with their flags', () => {
    const options = languageOptions(LANGUAGES);
    expect(options.length).toBe(LANGUAGES.length);
    expect(options[0]).toEqual({ value: 'es', label: 'Español', flag: 'flagSpain' });
  });

  it('builds translated options from values', () => {
    expect(keyedOptions(['leader', 'follower'], 'roles.')).toEqual([
      { value: 'leader', key: 'roles.leader' },
      { value: 'follower', key: 'roles.follower' },
    ]);
  });
});
