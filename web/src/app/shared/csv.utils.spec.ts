import { decodeCsv, parseCsv, downloadCsv, toCsv } from './csv.utils';

describe('toCsv', () => {
  it('uses ";" and decimal commas for Spanish, and quotes when needed', () => {
    expect(
      toCsv(
        [
          ['Clase', 'Asistencia'],
          ['Lindy; "Beg"', 0.625],
        ],
        'es',
      ),
    ).toBe('\uFEFFClase;Asistencia\r\n"Lindy; ""Beg""";0,625\r\n');
  });

  it('keeps text that looks like a formula as plain text, but not negative numbers', () => {
    expect(toCsv([['=HYPERLINK("x")', '+34 600', '@me', -2]], 'en')).toBe(
      '\uFEFF"\'=HYPERLINK(""x"")",\'+34 600,\'@me,-2\r\n',
    );
  });

  it('uses "," for English and leaves empty cells for null', () => {
    expect(toCsv([['a', null, 1.5]], 'en')).toBe('\uFEFFa,,1.5\r\n');
  });
});

describe('downloadCsv', () => {
  it('offers the CSV as a file and frees it afterwards', () => {
    vi.useFakeTimers();
    const create = vi.fn(() => 'blob:csv');
    const revoke = vi.fn();
    Object.assign(URL, { createObjectURL: create, revokeObjectURL: revoke });
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    downloadCsv('stats.csv', 'a;b\r\n');
    expect(create).toHaveBeenCalledWith(expect.any(Blob));
    expect(click).toHaveBeenCalled();
    const link = click.mock.instances[0] as unknown as HTMLAnchorElement;
    expect(link.download).toBe('stats.csv');
    vi.advanceTimersByTime(1000);
    expect(revoke).toHaveBeenCalledWith('blob:csv');
    vi.useRealTimers();
  });
});

describe('parseCsv', () => {
  it('reads Spanish Excel files with ";" and quoted cells', () => {
    const text =
      '\uFEFFNombre;Correo\r\n"Ruiz; Eva";eva@example.com\r\n"Say ""hi""";x@y.es\r\n\r\n';
    expect(parseCsv(text)).toEqual([
      ['Nombre', 'Correo'],
      ['Ruiz; Eva', 'eva@example.com'],
      ['Say "hi"', 'x@y.es'],
    ]);
  });

  it('reads "," and tabs, Unix line ends, a last line without an end and line breaks in quotes', () => {
    expect(parseCsv('a,b\n1,2')).toEqual([
      ['a', 'b'],
      ['1', '2'],
    ]);
    expect(parseCsv('a\tb\n"x\ny"\t2\n')).toEqual([
      ['a', 'b'],
      ['x\ny', '2'],
    ]);
    expect(parseCsv('\r\n')).toEqual([]);
  });

  it('keeps a quote inside a cell as text, without swallowing the rows after it', () => {
    expect(parseCsv('Nombre;Correo\nPepe "El;p@x.es\nEva;e@x.es\n')).toEqual([
      ['Nombre', 'Correo'],
      ['Pepe "El', 'p@x.es'],
      ['Eva', 'e@x.es'],
    ]);
    expect(parseCsv('Juan "Juanjo" Gil,j@x.es')).toEqual([['Juan "Juanjo" Gil', 'j@x.es']]);
    expect(parseCsv('a, "b, c"')).toEqual([['a', 'b, c']]);
  });
});

describe('decodeCsv', () => {
  it('reads UTF-8, and falls back to Windows-1252 for files Excel saved the old way', () => {
    expect(decodeCsv(new TextEncoder().encode('Íñigo').buffer)).toBe('Íñigo');
    expect(decodeCsv(new Uint8Array([0xcd, 0xf1, 0x69]).buffer)).toBe('Íñi');
  });
});
