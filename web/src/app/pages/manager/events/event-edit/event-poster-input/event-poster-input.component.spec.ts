import { TestBed } from '@angular/core/testing';
import {
  mockNotify,
  mockService,
  provideTestApp,
  textOf,
  StandIns,
} from '../../../../../../testing/providers';
import { SessionService } from '../../../../../core/session.service';
import { PosterImageService } from '../poster-image.service';
import { EventPosterInputComponent } from './event-poster-input.component';

describe('EventPosterInputComponent', () => {
  function render(
    src: string | null,
    shrink: StandIns<PosterImageService>['shrink'] = vi.fn().mockResolvedValue('data:image/webp;x'),
  ) {
    const images = mockService(PosterImageService, { shrink });
    const notify = mockNotify();
    TestBed.configureTestingModule({
      imports: [EventPosterInputComponent],
      providers: [provideTestApp(), images.provider, notify.provider],
    });
    const fixture = TestBed.createComponent(EventPosterInputComponent);
    fixture.componentRef.setInput('src', src);
    fixture.componentRef.setInput('kind', 'party');
    const picked: (string | null)[] = [];
    fixture.componentInstance.picked.subscribe((v) => picked.push(v));
    fixture.detectChanges();
    return { fixture, el: fixture.nativeElement as HTMLElement, picked, notify: notify.mock };
  }

  function choose(el: HTMLElement, file?: File) {
    const input = el.querySelector<HTMLInputElement>('[data-testid="poster-file"]')!;
    Object.defineProperty(input, 'files', { value: file ? [file] : [], configurable: true });
    input.dispatchEvent(new Event('change'));
  }

  const png = new File(['x'], 'poster.png', { type: 'image/png' });

  it('opens the file picker from the button and sends the shrunk image', async () => {
    const { el, picked } = render(null);
    const input = el.querySelector<HTMLInputElement>('[data-testid="poster-file"]')!;
    const click = vi.spyOn(input, 'click').mockImplementation(() => undefined);
    [...el.querySelectorAll('button')]
      .find((b) => textOf(b).includes('events.form.addPoster'))!
      .click();
    expect(click).toHaveBeenCalled();
    choose(el, png);
    await new Promise((r) => setTimeout(r));
    expect(picked).toEqual(['data:image/webp;x']);
    expect(textOf(el)).not.toContain('events.form.removePoster');
  });

  it('does nothing when no file is chosen', async () => {
    const { el, picked } = render(null);
    choose(el);
    await new Promise((r) => setTimeout(r));
    expect(picked).toEqual([]);
  });

  it('says when the image cannot be used', async () => {
    const { el, notify, picked } = render(null, vi.fn().mockRejectedValue(new Error('type')));
    choose(el, png);
    await new Promise((r) => setTimeout(r));
    expect(picked).toEqual([]);
    expect(notify.error).toHaveBeenCalledWith(null, 'events.form.badPoster');
  });

  it('takes the poster away', () => {
    const { el, picked } = render('api/events/1/poster');
    expect(textOf(el)).toContain('events.form.changePoster');
    [...el.querySelectorAll('button')]
      .find((b) => textOf(b).includes('events.form.removePoster'))!
      .click();
    expect(picked).toEqual([null]);
  });

  it('takes no picture in the public demo, and says so', () => {
    const { fixture, el } = render('api/events/1/poster');
    TestBed.inject(SessionService).demo.set(true);
    fixture.detectChanges();
    expect(textOf(el)).toContain('demo.noUploads');
    expect(el.querySelector('input, button')).toBeNull();
  });
});
