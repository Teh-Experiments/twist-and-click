import { TestBed } from '@angular/core/testing';
import { session } from '../../../../testing/fixtures';
import {
  clickButton,
  mockNotify,
  mockService,
  provideTestApp,
  settle,
  textOf,
  UNUSED,
} from '../../../../testing/providers';
import { recap } from '../../../../testing/recaps.fixtures';
import { Recap } from '../../../core/models/recap.model';
import { RecapsApiService } from '../../../core/recaps-api.service';
import { SessionService } from '../../../core/session.service';
import { DialogService } from '../../dialog.service';
import { SessionRecapComponent } from './session-recap.component';

describe('SessionRecapComponent', () => {
  function render(value: Recap | null, canAdd = true, open = vi.fn(), demo = false) {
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
    clickButton(el, 'recaps.add');
    await settle(fixture);
    expect(changed).not.toHaveBeenCalled();
    clickButton(el, 'recaps.add');
    await settle(fixture);
    expect(open.mock.calls[0][1]).toMatchObject({ sessionId: 100, replacing: false, note: null });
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
    expect(open.mock.calls[0][1]).toMatchObject({ replacing: true, note: 'Swingout from closed' });
  });

  it('gives no last day when the school keeps the videos', () => {
    const text = textOf(render(recap({ last_day: null }), true).el);
    expect(text).toContain('recaps.addedBy');
    expect(text).not.toContain('recaps.until');
  });

  it('edits the note', async () => {
    const open = vi.fn(async (_c: unknown, data: { save(v: object): Promise<unknown> }) =>
      data.save({ note: '  ' }),
    );
    const { fixture, el, api, changed } = render(recap({ note: null }), true, open);
    clickButton(el, 'recaps.editNote');
    await settle(fixture);
    expect(api.setNote).toHaveBeenCalledWith(5, null);
    expect(changed).toHaveBeenCalled();

    open.mockResolvedValueOnce(undefined);
    changed.mockClear();
    clickButton(el, 'recaps.editNote');
    await settle(fixture);
    expect(changed).not.toHaveBeenCalled();
  });

  it('deletes it after asking', async () => {
    const open = vi.fn().mockResolvedValueOnce(false).mockResolvedValue(true);
    const { fixture, el, api, notify, changed } = render(recap(), false, open);
    expect(textOf(el)).not.toContain('recaps.replace');
    clickButton(el, 'common.delete');
    await settle(fixture);
    expect(api.remove).not.toHaveBeenCalled();
    clickButton(el, 'common.delete');
    await settle(fixture);
    expect(api.remove).toHaveBeenCalledWith(5);
    expect(notify.success).toHaveBeenCalledWith('common.deleted');
    api.remove.mockRejectedValueOnce(new Error('x'));
    clickButton(el, 'common.delete');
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
    expect(demo.querySelector('button')).toBeNull();
  });
});
