import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { EngagementApiService } from '../../../../core/engagement-api.service';
import { StudentsApiService } from '../../../../core/students-api.service';
import { SchoolClockService } from '../../../../core/school-clock.service';
import { Student, Term } from '../../../../core/school.model';
import { student, term } from '../../../../../testing/fixtures';
import {
  clickButton,
  formDialogs,
  mockDialogs,
  mockNotify,
  mockService,
  provideTestApp,
  settle,
  textOf,
  later,
  findButton,
} from '../../../../../testing/providers';
import { StudentsActionsComponent } from './students-actions.component';

@Component({
  imports: [StudentsActionsComponent],
  template: `<app-students-actions
    [selected]="selected()"
    [shown]="shown()"
    [term]="term()"
    previousTerm="Autumn"
    (cleared)="events.push('cleared')"
    (changed)="events.push('changed')"
  />`,
})
class Host {
  readonly selected = signal<Student[]>([]);
  readonly shown = signal<Student[]>([]);
  readonly term = signal<Term | null>(term({ id: 8, name: 'Winter', ends_on: '2027-03-31' }));
  readonly events: string[] = [];
}

describe('StudentsActionsComponent', () => {
  const lola = student({ id: 1, name: 'Lola', enrolments_count: 2 });
  const nora = student({ id: 2, name: 'Nora', enrolments_count: 0 });
  const eva = student({ id: 3, name: 'Eva', invitation_pending: true, enrolments_count: 0 });

  async function render(dialogs = formDialogs(), shown = [lola, nora, eva]) {
    const api = mockService(StudentsApiService, { inviteMany: { sent: 1 } });
    const engagement = mockService(EngagementApiService, {
      remindToRenew: { sent: 2, skipped: 0 },
    });
    const notify = mockNotify();
    TestBed.configureTestingModule({
      imports: [Host],
      providers: [
        provideTestApp(),
        api.provider,
        engagement.provider,
        notify.provider,
        dialogs.provider,
      ],
    });
    TestBed.inject(SchoolClockService).now.set(Date.parse('2027-01-04T10:00:00Z'));
    const fixture = TestBed.createComponent(Host);
    fixture.componentInstance.shown.set(shown);
    fixture.detectChanges();
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    return {
      fixture,
      el,
      host: fixture.componentInstance,
      api: api.mock,
      engagement: engagement.mock,
      notify: notify.mock,
      dialogs: dialogs.mock,
    };
  }

  it('offers the actions for everyone shown, with how many each reaches', async () => {
    const { el } = await render();
    const text = textOf(el);
    expect(text).toContain('students.remind.button 2');
    expect(text).toContain('students.resendInvite 1');
    expect(text).toContain('students.exportCsv');
    expect(text).not.toContain('students.selectedCount');
  });

  it('acts on the students ticked instead, and unticks them', async () => {
    const { fixture, el, host } = await render();
    host.selected.set([lola]);
    await settle(fixture);
    expect(textOf(el)).toContain('students.selectedCount.one');
    expect(textOf(el)).not.toContain('students.remind.button');
    expect(textOf(el)).not.toContain('students.resendInvite');
    clickButton(el, 'students.clearSelection');
    expect(host.events).toEqual(['cleared']);
  });

  it('offers no reminder for a term that is over, or without a term', async () => {
    const { fixture, el, host } = await render();
    host.term.set(term({ id: 6, ends_on: '2026-12-31' }));
    await settle(fixture);
    expect(textOf(el)).not.toContain('students.remind.button');
    host.term.set(null);
    await settle(fixture);
    expect(textOf(el)).not.toContain('students.remind.button');
  });

  it('emails the reminder with the note, a hundred at a time', async () => {
    const many = Array.from({ length: 130 }, (_, i) =>
      student({ id: 100 + i, enrolments_count: 0 }),
    );
    const { fixture, el, host, engagement, notify, dialogs } = await render(
      formDialogs({ note: '  Early bird until Friday  ' }),
      many,
    );
    clickButton(el, 'students.remind.button');
    await settle(fixture);
    const data = dialogs.open.mock.calls[0][1] as { title: string; fields: { hint: string }[] };
    expect(data.title).toBe('students.remind.title');
    expect(data.fields[0].hint).toBe('students.remind.hint.other');
    expect(engagement.remindToRenew).toHaveBeenCalledTimes(2);
    expect(engagement.remindToRenew.mock.calls[0]).toEqual([
      8,
      many.slice(0, 100).map((s) => s.id),
      'Early bird until Friday',
    ]);
    expect(engagement.remindToRenew.mock.calls[1][1]).toHaveLength(30);
    expect(notify.success).toHaveBeenCalledWith('students.remind.sent.other', { n: 4 });
    expect(host.events).toEqual(['cleared']);
  });

  it('sends no note when it is left empty, and nothing when the dialog is closed', async () => {
    const { fixture, el, engagement, host } = await render(formDialogs({ note: ' ' }, undefined));
    clickButton(el, 'students.remind.button');
    await settle(fixture);
    expect(engagement.remindToRenew).toHaveBeenCalledWith(8, [2, 3], null);
    clickButton(el, 'students.remind.button');
    await settle(fixture);
    expect(engagement.remindToRenew).toHaveBeenCalledTimes(1);
    expect(host.events).toEqual(['cleared']);
  });

  it('sends the invitations again, twenty at a time, after asking', async () => {
    const pending = Array.from({ length: 25 }, (_, i) =>
      student({ id: 200 + i, invitation_pending: true }),
    );
    const { fixture, el, api, notify, host, dialogs } = await render(mockDialogs(true), pending);
    clickButton(el, 'students.resendInvite');
    await settle(fixture);
    expect(dialogs.open.mock.calls[0][1]).toMatchObject({ title: 'students.resend.title.other' });
    expect(api.inviteMany.mock.calls.map((c) => c[0].length)).toEqual([20, 5]);
    expect(notify.success).toHaveBeenCalledWith('students.resend.sent.other', { n: 2 });
    expect(host.events).toEqual(['cleared', 'changed']);
  });

  it('cannot send them twice while they are going out', async () => {
    const { fixture, el, api } = await render(mockDialogs(true, true));
    const sending = later<{ sent: number }>();
    api.inviteMany.mockReturnValueOnce(sending.promise);
    clickButton(el, 'students.resendInvite');
    await settle(fixture);
    const button = findButton(el, 'students.resendInvite') as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    sending.resolve({ sent: 1 });
    await settle(fixture);
    expect(button.disabled).toBe(false);
    expect(api.inviteMany).toHaveBeenCalledTimes(1);
  });

  it('invites everyone nobody has invited yet', async () => {
    const rosa = student({ id: 5, name: 'Rosa', never_invited: true });
    const { fixture, el, api, dialogs } = await render(mockDialogs(true), [lola, eva, rosa]);
    expect(textOf(el)).toContain('students.inviteAll.button 1');
    clickButton(el, 'students.inviteAll.button');
    await settle(fixture);
    expect(dialogs.open.mock.calls[0][1]).toMatchObject({
      title: 'students.inviteAll.title.one',
      confirm: 'students.sendInvitation',
    });
    expect(api.inviteMany.mock.calls).toEqual([[[5]]]);
  });

  it('sends no invitations when not confirmed, and reports a failure', async () => {
    const { fixture, el, api, notify, host } = await render(mockDialogs(false, true));
    clickButton(el, 'students.resendInvite');
    await settle(fixture);
    expect(api.inviteMany).not.toHaveBeenCalled();
    api.inviteMany.mockRejectedValue(new Error('x'));
    clickButton(el, 'students.resendInvite');
    await settle(fixture);
    expect(notify.error).toHaveBeenCalled();
    expect(host.events).toEqual(['changed']);
  });

  it('downloads the students as a spreadsheet named after the term', async () => {
    const { fixture, el, host } = await render();
    Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:csv'), revokeObjectURL: vi.fn() });
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    clickButton(el, 'students.exportCsv');
    expect((click.mock.instances[0] as unknown as HTMLAnchorElement).download).toBe(
      'students-Winter.csv',
    );
    host.term.set(null);
    await settle(fixture);
    clickButton(el, 'students.exportCsv');
    expect((click.mock.instances[1] as unknown as HTMLAnchorElement).download).toBe('students.csv');
    click.mockRestore();
  });
});
