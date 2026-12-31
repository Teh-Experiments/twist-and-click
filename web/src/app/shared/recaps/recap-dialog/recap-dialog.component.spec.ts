import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  clickButton,
  fill,
  findButton,
  mockDialogs,
  provideDialog,
  provideTestApp,
  settle,
  textOf,
} from '../../../../testing/providers';
import { recap } from '../../../../testing/recaps.fixtures';
import { NotifyService } from '../../../core/notify.service';
import { DialogService } from '../../dialog.service';
import { PublishStep, RecapPublishService } from '../recap-publish.service';
import { MAX_NOTE } from '../recap.utils';
import { VideoError } from '../recap-video.service';
import { RecapDialogComponent, RecapDialogData, openRecap } from './recap-dialog.component';

describe('RecapDialogComponent', () => {
  const file = new File(['x'], 'class.mp4', { type: 'video/mp4' });

  beforeEach(() => {
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:preview');
    vi.spyOn(URL, 'revokeObjectURL').mockReturnValue();
  });
  afterEach(() => vi.restoreAllMocks());

  async function render(data: Partial<RecapDialogData> = {}) {
    const dialog = provideDialog({
      sessionId: 100,
      label: 'Lindy Hop · Beginners',
      replacing: false,
      hasNotes: false,
      ...data,
    });
    const publishing = {
      step: signal<PublishStep>('idle'),
      percent: signal(0),
      publish: vi.fn().mockResolvedValue(recap()),
      cancel: vi.fn(),
    };
    TestBed.configureTestingModule({
      imports: [RecapDialogComponent],
      providers: [provideTestApp(), ...dialog.providers],
    });
    TestBed.overrideComponent(RecapDialogComponent, {
      set: { providers: [{ provide: RecapPublishService, useValue: publishing }] },
    });
    const fixture = TestBed.createComponent(RecapDialogComponent);
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const pick = async (...files: File[]) => {
      const input = el.querySelector<HTMLInputElement>('[data-testid="recap-file"]')!;
      Object.defineProperty(input, 'files', { value: files, configurable: true });
      input.dispatchEvent(new Event('change'));
      await settle(fixture);
    };
    return { fixture, el, pick, publishing, ref: dialog.ref };
  }

  it('asks for a video first, with the reminder about who is on camera', async () => {
    const { el, pick } = await render();
    expect(textOf(el)).toContain('recaps.choose');
    expect(textOf(el)).toContain('recaps.onCamera');
    expect(textOf(el)).not.toContain('recaps.publish');
    await pick();
    expect(el.querySelector('video')).toBeNull();
  });

  it('previews it and publishes it with the note', async () => {
    const { fixture, el, pick, publishing, ref } = await render();
    await pick(file);
    expect(el.querySelector('video')!.getAttribute('src')).toBe('blob:preview');
    fill(el, '#recap-note', '  The new turn ');
    await settle(fixture);
    clickButton(el, 'recaps.publish');
    await settle(fixture);
    expect(publishing.publish).toHaveBeenCalledWith(100, file, 'The new turn');
    expect(ref.close).toHaveBeenCalledWith(true);
  });

  it('shows the name of a video the browser cannot preview, and lets another be chosen', async () => {
    const { fixture, el, pick } = await render({ replacing: true });
    expect(textOf(el)).toContain('recaps.replaceTitle');
    await pick(file);
    el.querySelector('video')!.dispatchEvent(new Event('error'));
    await settle(fixture);
    expect(textOf(el)).toContain('class.mp4');
    await pick(file);
    expect(el.querySelector('video')).not.toBeNull();
  });

  it('leaves the notes the date has as they are', async () => {
    const { fixture, el, pick, publishing } = await render({ hasNotes: true });
    await pick(file);
    expect(el.querySelector('#recap-note')).toBeNull();
    clickButton(el, 'recaps.publish');
    await settle(fixture);
    expect(publishing.publish).toHaveBeenCalledWith(100, file, null);
  });

  it('shows how far it is, and Cancel stops it without closing', async () => {
    const { fixture, el, pick, publishing, ref } = await render();
    await pick(file);
    publishing.step.set('sending');
    publishing.percent.set(40);
    await settle(fixture);
    expect(textOf(el)).toContain('recaps.steps.sending');
    expect(textOf(el)).toContain('40 %');
    expect((findButton(el, 'recaps.publish') as HTMLButtonElement).disabled).toBe(true);
    clickButton(el, 'common.cancel');
    expect(publishing.cancel).toHaveBeenCalled();
    expect(ref.close).not.toHaveBeenCalled();
    publishing.step.set('idle');
    clickButton(el, 'common.cancel');
    expect(ref.close).toHaveBeenCalledWith(false);
  });

  it('says that nothing was published when Back closes it halfway', async () => {
    const { fixture, publishing } = await render();
    const said = vi.spyOn(TestBed.inject(NotifyService), 'errorText').mockReturnValue();
    publishing.step.set('sending');
    fixture.destroy();
    expect(publishing.cancel).toHaveBeenCalled();
    expect(said).toHaveBeenCalledWith('recaps.interrupted');
  });

  it('explains what went wrong and keeps the video', async () => {
    const { fixture, el, pick, publishing } = await render();
    await pick(file);
    const attempt = async (err: unknown) => {
      publishing.publish.mockRejectedValueOnce(err);
      clickButton(el, 'recaps.publish');
      await settle(fixture);
      return el.querySelector('[role="alert"]')?.textContent?.trim();
    };
    expect(await attempt(new VideoError('too_long'))).toBe('recaps.problems.too_long');
    expect(await attempt(new Error('x'))).toBe('errors.unknown');
    expect(await attempt(new DOMException('stop', 'AbortError'))).toBeUndefined();
    expect(el.querySelector('video')).not.toBeNull();
  });

  it('does not publish with a note that is too long', async () => {
    const { fixture, el, pick, ref } = await render();
    document.body.append(el);
    await pick(file);
    fill(el, '#recap-note', 'x'.repeat(MAX_NOTE + 1));
    await settle(fixture);
    clickButton(el, 'recaps.publish');
    await settle(fixture);
    expect(ref.close).not.toHaveBeenCalled();
    expect(document.activeElement?.id).toBe('recap-note');
    expect(textOf(el.querySelector('[data-testid=letters]')!)).toContain('lettersOver.one');
  });

  it('opens as a dialog a stray tap does not close', async () => {
    const dialogs = mockDialogs(true, undefined);
    TestBed.configureTestingModule({ providers: [dialogs.provider] });
    const service = TestBed.inject(DialogService);
    const data = { sessionId: 1, label: 'x', replacing: false, hasNotes: false };
    expect(await openRecap(service, data)).toBe(true);
    expect(await openRecap(service, data)).toBe(false);
    expect(dialogs.mock.open).toHaveBeenCalledWith(RecapDialogComponent, data, 'md', true);
  });
});
