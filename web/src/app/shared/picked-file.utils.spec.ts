import { pickedFile } from './picked-file.utils';

describe('pickedFile', () => {
  it('takes the file and empties the input, so the same one can be chosen again', () => {
    const file = new File(['name'], 'students.csv');
    const target = { files: [file], value: 'C:\\fakepath\\students.csv' };
    expect(pickedFile({ target } as unknown as Event)).toBe(file);
    expect(target.value).toBe('');
  });

  it('is null when none was chosen', () => {
    expect(pickedFile({ target: { files: [], value: '' } } as unknown as Event)).toBeNull();
  });
});
