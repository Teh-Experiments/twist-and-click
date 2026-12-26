/**
 * Builds a CSV file that opens correctly in spreadsheet apps: a byte order
 * mark so accents survive, and the list separator the language expects
 * (Spanish Excel splits on ";", English on ","). Text that looks like a
 * formula is never run as one.
 */
export function toCsv(rows: (string | number | null)[][], lang: string): string {
  const sep = lang.startsWith('en') ? ',' : ';';
  const cell = (v: string | number | null) => {
    if (v === null) return '';
    let s = String(v);
    if (typeof v === 'number' && sep === ';') s = s.replace('.', ',');
    // Text a spreadsheet would run as a formula (a name such as "=HYPERLINK(...)")
    // is kept as plain text by a leading apostrophe.
    if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return s.includes(sep) || /["\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return '\uFEFF' + rows.map((r) => r.map(cell).join(sep)).join('\r\n') + '\r\n';
}

/** Offers a CSV string as a file download. */
export function downloadCsv(filename: string, csv: string): void {
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Reads a CSV file as a spreadsheet app saves it: "," ";" or tab as the
 * separator (whichever the first line uses most), quoted cells with "" for a
 * quote, and Windows or Unix line ends. A quote further on in a cell is part
 * of its text (Juan "Juanjo" Gil). Empty lines are left out.
 */
export function parseCsv(text: string): string[][] {
  const src = text.replace(/^\uFEFF/, '');
  const firstLine = src.split(/\r?\n/, 1)[0] ?? '';
  const outside = firstLine.replace(/"[^"]*"/g, '');
  const sep = [';', ',', '\t'].reduce((best, c) =>
    outside.split(c).length > outside.split(best).length ? c : best,
  );

  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        quoted = false;
      } else {
        cell += ch;
      }
    } else if (ch === '"' && cell.trim() === '') {
      cell = '';
      quoted = true;
    } else if (ch === sep) {
      row.push(cell);
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  if (cell !== '' || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows.map((r) => r.map((c) => c.trim())).filter((r) => r.some((c) => c !== ''));
}

/**
 * The text of a CSV file. Excel saves UTF-8 only when asked ("CSV UTF-8");
 * otherwise Windows-1252, which is tried when the bytes are not valid UTF-8.
 */
export function decodeCsv(bytes: ArrayBuffer): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1252').decode(bytes);
  }
}
