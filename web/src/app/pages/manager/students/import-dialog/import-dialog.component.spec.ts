import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { StudentsApiService } from '../../../../core/students-api.service';
import {
  choose,
  optionsOf,
  clickButton,
  later,
  mockService,
  provideDialog,
  provideTestApp,
  settle,
  textOf,
} from '../../../../../testing/providers';
import { ImportDialogComponent } from './import-dialog.component';

describe('ImportDialogComponent', () => {
  async function render() {
    const api = mockService(StudentsApiService, {
      checkImport: vi.fn().mockResolvedValue({ skipped: [] }),
      importStudents: vi.fn().mockResolvedValue({
        created: [1, 2],
        skipped: [{ row: 2, email: 'pepe@example.com', reason: 'exists' }],
      }),
      inviteStudents: vi.fn().mockResolvedValue({ sent: 2, failed: 0 }),
    });
    const dialog = provideDialog({});
    TestBed.configureTestingModule({
      imports: [ImportDialogComponent],
      providers: [provideTestApp(), api.provider, dialog.providers],
    });
    const fixture = TestBed.createComponent(ImportDialogComponent);
    fixture.detectChanges();
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const pick = async (text: string) => {
      const input = el.querySelector<HTMLInputElement>('#im-file')!;
      const file = new File([text], 'alumnos.csv', { type: 'text/csv' });
      Object.defineProperty(input, 'files', { value: [file], configurable: true });
      input.dispatchEvent(new Event('change'));
      await settle(fixture);
      await settle(fixture);
    };
    return { fixture, el, api: api.mock, ref: dialog.ref, pick };
  }

  const CSV =
    'Nombre;Apellidos;Correo;Móvil\nEva;Ruiz;EVA@example.com;600\nPepe;;pepe@example.com;\nSin correo;;;\n';

  it('guesses the columns from the headers, previews and imports with invitations', async () => {
    const { fixture, el, api, ref, pick } = await render();
    await pick(CSV);
    expect(textOf(el.querySelector('#im-email')!)).toContain('Correo');
    const text = textOf(el);
    expect(text).toContain('Eva Ruiz');
    expect(text).toContain('eva@example.com');
    expect(text).toContain('import.incomplete');

    el.querySelector<HTMLInputElement>('#im-invite')!.click();
    fixture.detectChanges();
    clickButton(el, 'import.action');
    await settle(fixture);
    await settle(fixture);
    expect(api.importStudents).toHaveBeenCalledWith(
      [
        { name: 'Eva Ruiz', email: 'eva@example.com', phone: '600' },
        { name: 'Pepe', email: 'pepe@example.com', phone: null },
      ],
      null,
    );
    expect(api.inviteStudents).toHaveBeenCalledWith([1, 2]);
    expect(textOf(el)).toContain('import.created');
    expect(textOf(el)).toContain('import.invited');
    expect(textOf(el)).toContain('import.skipped.exists');
    clickButton(el, 'common.close');
    expect(ref.close).toHaveBeenCalledWith(true);
  });

  it('works without headers, finding the email by its content, and columns can be changed', async () => {
    const { fixture, el, pick } = await render();
    await pick('Eva Ruiz,eva@example.com\nPepe,pepe@example.com\n');
    expect(el.querySelector<HTMLInputElement>('#im-headers')!.checked).toBe(false);
    expect(textOf(el)).toContain('import.column');
    expect(textOf(el.querySelector('#im-email')!)).toContain('eva@example.com');
    choose(el, '#im-phone', 'import.column');
    fixture.detectChanges();
    el.querySelector<HTMLInputElement>('#im-headers')!.click();
    await settle(fixture);
    // The first row is now the headers, so its cells name the columns.
    expect(optionsOf(el, '#im-name')).toContain('Eva Ruiz');
  });

  it('says beforehand which rows the school would skip', async () => {
    const { fixture, el, api, pick } = await render();
    api.checkImport.mockResolvedValue({
      skipped: [{ row: 1, email: 'pepe@example.com', reason: 'exists' }],
    });
    await pick(CSV);
    expect(api.checkImport).toHaveBeenLastCalledWith([
      { name: 'Eva Ruiz', email: 'eva@example.com', phone: '600' },
      { name: 'Pepe', email: 'pepe@example.com', phone: null },
    ]);
    const page = fixture.componentInstance as unknown as { ready(): number; incomplete(): number };
    expect(page.ready()).toBe(1);
    expect(page.incomplete()).toBe(1);
    expect(textOf(el)).toContain('import.skipped.exists');
    expect(textOf(el)).not.toContain('import.skipped.duplicate');
  });

  it('counts in the result the rows it never sent', async () => {
    const { fixture, el, api, pick } = await render();
    api.importStudents.mockResolvedValue({
      created: [1],
      skipped: [{ row: 1, email: 'pepe@example.com', reason: 'invalid' }],
    });
    await pick(CSV);
    clickButton(el, 'import.action');
    await settle(fixture);
    const left = el.querySelector('details')!;
    expect(textOf(left)).toContain('import.skipped.invalid.other');
    expect(textOf(left)).toContain('pepe@example.com, ');
  });

  it('counts every row when they cannot be checked', async () => {
    const { fixture, el, api, pick } = await render();
    api.checkImport.mockRejectedValue(new Error('offline'));
    await pick(CSV);
    expect((fixture.componentInstance as unknown as { ready(): number }).ready()).toBe(2);
    clickButton(el, 'import.action');
    expect(api.importStudents).toHaveBeenCalled();
  });

  it('says when the file is empty, and when the import fails', async () => {
    const { fixture, el, api, pick } = await render();
    await pick('\n');
    expect(textOf(el)).toContain('import.empty');
    await pick(CSV);
    api.importStudents.mockRejectedValue(
      new HttpErrorResponse({
        status: 422,
        error: { message: 'x', errors: { rows: ['Too many'] } },
      }),
    );
    clickButton(el, 'import.action');
    await settle(fixture);
    expect(textOf(el)).toContain('Too many');
  });

  it('counts invitations that could not be sent', async () => {
    const { fixture, el, api, pick } = await render();
    api.importStudents.mockResolvedValue({
      created: Array.from({ length: 12 }, (_, i) => i + 1),
      skipped: [],
    });
    api.inviteStudents
      .mockResolvedValueOnce({ sent: 9, failed: 1 })
      .mockRejectedValueOnce(new Error('x'));
    await pick(CSV);
    el.querySelector<HTMLInputElement>('#im-invite')!.click();
    fixture.detectChanges();
    clickButton(el, 'import.action');
    await settle(fixture);
    await settle(fixture);
    expect(api.inviteStudents).toHaveBeenCalledTimes(2);
    expect(textOf(el)).toContain('import.inviteFailed');
  });

  it('refuses more than 500 students and does nothing without a file', async () => {
    const { fixture, el, api, pick } = await render();
    const page = fixture.componentInstance as unknown as { save(): Promise<void> };
    await page.save();
    expect(api.importStudents).not.toHaveBeenCalled();
    const many = Array.from({ length: 501 }, (_, i) => `S${i};s${i}@example.com`).join('\n');
    await pick('Name;Email\n' + many);
    expect(textOf(el)).toContain('import.tooMany');
    await page.save();
    expect(api.importStudents).not.toHaveBeenCalled();
  });

  it('closes with false when nothing was imported', async () => {
    const { el, ref } = await render();
    clickButton(el, 'common.cancel');
    expect(ref.close).toHaveBeenCalledWith();
  });

  it.each([
    ['Prénom;Nom;Courriel;Téléphone', 'French'],
    ['Vorname;Name;E-Mail-Adresse;Telefonnummer', 'German'],
    ['Vorname;Nachname;E-Mail;Handy', 'German, with "Nachname"'],
    ['First name;Last name;Email;Phone', 'English'],
  ])('knows the columns "%s" (%s)', async (headers) => {
    const { el, pick } = await render();
    await pick(`${headers}\nZoé;Durand;zoe@example.com;0612\n`);
    expect(textOf(el)).toContain('Zoé Durand');
    expect(textOf(el)).toContain('zoe@example.com');
    expect(textOf(el)).toContain('0612');
  });

  it('takes a lone "Nom" or "Name" as the whole name', async () => {
    const { el, pick } = await render();
    await pick('Nom;Mail\nZoé Durand;zoe@example.com\n');
    expect(textOf(el)).toContain('Zoé Durand');
  });

  it('waits for the check before importing', async () => {
    const { fixture, el, api, pick } = await render();
    const { promise, resolve } = later<{ skipped: [] }>();
    api.checkImport.mockReturnValue(promise);
    await pick(CSV);
    const send = () => el.querySelector<HTMLButtonElement>('button[type=submit]')!;
    expect(send().disabled).toBe(true);
    resolve({ skipped: [] });
    await settle(fixture);
    expect(send().disabled).toBe(false);
  });
});
