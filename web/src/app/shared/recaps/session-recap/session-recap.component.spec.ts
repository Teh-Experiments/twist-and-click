import { TestBed } from '@angular/core/testing';
import { session } from '../../../../testing/fixtures';
import {
  clickButton,
  mockDialogs,
  mockNotify,
  mockService,
  provideTestApp,
  settle,
  textOf,
  UNUSED,
} from '../../../../testing/providers';
import { notes, recap } from '../../../../testing/recaps.fixtures';
import { Recap } from '../../../core/models/recap.model';
import { RecapsApiService } from '../../../core/recaps-api.service';
import { SessionService } from '../../../core/session.service';
import { DialogService } from '../../dialog.service';
import { REMOVED } from '../../dialog-action.utils';
import { SessionRecapComponent } from './session-recap.component';

describe('SessionRecapComponent', () => {
  function render(
    value: Recap | null,
    canAdd = true,
    open = vi.fn(),
    demo = false,
    canNote = canAdd,
  ) {
    const api = mockService(RecapsApiService, { setNote: { data: recap() }, remove: UNUSED });
    const notify = mockNotify();
    TestBed.configureTestingModule({
      imports: [SessionRecapComponent],
      providers: [
        provideTestApp(),
        api.provider,
        notify.provider,
        { provide: DialogService, useValue: { open } },
      ],
    });
    TestBed.inject(SessionService).demo.set(demo);
    const fixture = TestBed.createComponent(SessionRecapComponent);
    fixture.componentRef.setInput('session', session());
    fixture.componentRef.setInput('recap', value);
    fixture.componentRef.setInput('canAdd', canAdd);
    fixture.componentRef.setInput('canNote', canNote);
    const changed = vi.fn();
    fixture.componentInstance.changed.subscribe(changed);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    return { fixture, el, api: api.mock, notify: notify.mock, changed };
  }

  it('draws nothing for a date that has none and cannot get one', () => {
    expect(textOf(render(null, false).el).trim()).toBe('');
  });

  it('adds one', async () => {
    const open = vi.fn().mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    const { fixture, el, notify, changed } = render(null, true, open);
    clickButton(el, 'recaps.addVideo');
    await settle(fixture);
    expect(changed).not.toHaveBeenCalled();
    clickButton(el, 'recaps.addVideo');
    await settle(fixture);
    expect(open.mock.calls[0][1]).toMatchObject({
      sessionId: 100,
      replacing: false,
      hasNotes: false,
    });
    expect(open.mock.calls[0][1].label).toContain('Lindy Hop · Beginners · ');
    expect(notify.success).toHaveBeenCalledWith('recaps.published');
    expect(changed).toHaveBeenCalledTimes(1);
  });

  it('shows the video with who added it and until when, and replaces it', async () => {
    const open = vi.fn().mockResolvedValue(true);
    const { fixture, el } = render(recap(), true, open);
    const text = textOf(el);
    expect(el.querySelector('video')).not.toBeNull();
    expect(text).toContain('Swingout from closed');
    expect(text).toContain('recaps.addedBy');
    expect(text).toContain('recaps.until');
    clickButton(el, 'recaps.replace');
    await settle(fixture);
    expect(open.mock.calls[0][1]).toMatchObject({ replacing: true, hasNotes: true });
  });

  it('gives no last day when the school keeps the videos', () => {
    const text = textOf(render(recap({ last_day: null }), true).el);
    expect(text).toContain('recaps.addedBy');
    expect(text).not.toContain('recaps.until');
  });

  it('writes the first notes, saying what was there before', async () => {
    const open = vi.fn(async (_c: unknown, data: { save(v: object): Promise<unknown> }) =>
      data.save({ note: '  The new turn ' }),
    );
    const { fixture, el, api, notify, changed } = render(null, false, open, false, true);
    expect(textOf(el)).toContain('recaps.notesHelp');
    expect(textOf(el)).not.toContain('recaps.addVideo');
    clickButton(el, 'recaps.addNotes');
    await settle(fixture);
    expect(api.setNote).toHaveBeenCalledWith(100, 'The new turn', null);
    expect(notify.success).toHaveBeenCalledWith('common.saved');
    expect(changed).toHaveBeenCalledTimes(1);
    expect(open.mock.calls[0][1]).toMatchObject({ remove: undefined });

    // Refused, maybe, because the other teacher had just written: next time theirs are there.
    open.mockResolvedValueOnce(undefined);
    clickButton(el, 'recaps.addNotes');
    await settle(fixture);
    expect(notify.success).toHaveBeenCalledTimes(1);
    expect(changed).toHaveBeenCalledTimes(2);
  });

  it('edits notes, which emptied are deleted', async () => {
    const open = vi.fn(async (_c: unknown, data: { save(v: object): Promise<unknown> }) =>
      data.save({ note: '  ' }),
    );
    const { fixture, el, api } = render(notes(), true, open);
    expect(el.querySelector('video')).toBeNull();
    expect(textOf(el)).toContain('recaps.addVideo');
    expect(textOf(el)).not.toContain('recaps.deleteVideo');
    clickButton(el, 'recaps.editNotes');
    await settle(fixture);
    expect(api.setNote).toHaveBeenCalledWith(100, null, 'Swingout from closed');
  });

  it('lets notes longer than the limit, joined from two people, be edited', async () => {
    const open = vi.fn().mockResolvedValue(undefined);
    const { fixture, el } = render(notes({ note: 'x'.repeat(2500) }), true, open);
    clickButton(el, 'recaps.editNotes');
    await settle(fixture);
    expect(open.mock.calls[0][1].fields[0].maxLength).toBe(2500);
    TestBed.resetTestingModule();
    const short = render(notes(), true, open);
    clickButton(short.el, 'recaps.editNotes');
    await settle(short.fixture);
    expect(open.mock.calls[1][1].fields[0].maxLength).toBe(2000);
  });

  it('deletes notes from their dialog, which asks first', async () => {
    const dialogs = mockDialogs(REMOVED, true).mock;
    const open = vi.fn((of: never, data: object) => dialogs.open(of, data));
    const { fixture, el, api, notify, changed } = render(recap(), true, open);
    clickButton(el, 'recaps.editNotes');
    await settle(fixture);
    expect(open.mock.calls[0][1]).toMatchObject({ removeLabel: 'recaps.deleteNotes' });
    expect(open.mock.calls[1][1]).toMatchObject({
      title: 'recaps.deleteNotesTitle',
      message: 'recaps.deleteNotesHelp',
    });
    expect(api.setNote).toHaveBeenCalledWith(100, null, 'Swingout from closed');
    expect(notify.success).toHaveBeenCalledWith('common.deleted');
    expect(changed).toHaveBeenCalledTimes(1);
  });

  it('deletes the video after asking', async () => {
    const open = vi.fn().mockResolvedValueOnce(false).mockResolvedValue(true);
    const { fixture, el, api, notify, changed } = render(recap(), false, open);
    expect(textOf(el)).not.toContain('recaps.replace');
    clickButton(el, 'recaps.deleteVideo');
    await settle(fixture);
    expect(api.remove).not.toHaveBeenCalled();
    clickButton(el, 'recaps.deleteVideo');
    await settle(fixture);
    expect(api.remove).toHaveBeenCalledWith(5);
    expect(notify.success).toHaveBeenCalledWith('common.deleted');
    api.remove.mockRejectedValueOnce(new Error('x'));
    clickButton(el, 'recaps.deleteVideo');
    await settle(fixture);
    expect(notify.error).toHaveBeenCalled();
    expect(changed).toHaveBeenCalledTimes(2);
  });

  it('says when the file is gone, and that the demo takes no videos', () => {
    const { el } = render(recap({ file_missing: true, author: null }));
    expect(el.querySelector('video')).toBeNull();
    expect(textOf(el)).toContain('recaps.fileMissing');
    TestBed.resetTestingModule();
    const demo = render(null, true, vi.fn(), true).el;
    expect(textOf(demo)).toContain('recaps.demoLocked');
    expect(textOf(demo)).not.toContain('recaps.addVideo');
    expect(textOf(demo)).toContain('recaps.addNotes');
  });
});
