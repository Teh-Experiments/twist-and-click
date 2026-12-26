import { TestBed } from '@angular/core/testing';
import { provideTestApp, textOf } from '../../../../testing/providers';
import { recap } from '../../../../testing/recaps.fixtures';
import { RecapPlayerComponent } from './recap-player.component';

describe('RecapPlayerComponent', () => {
  it('plays without a download button, and says when it cannot', () => {
    TestBed.configureTestingModule({
      imports: [RecapPlayerComponent],
      providers: [provideTestApp()],
    });
    const fixture = TestBed.createComponent(RecapPlayerComponent);
    fixture.componentRef.setInput('recap', recap());
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const video = el.querySelector('video')!;
    expect(video.getAttribute('src')).toBe('api/recaps/5/video');
    expect(video.getAttribute('controlslist')).toBe('nodownload');
    const menu = new Event('contextmenu', { cancelable: true });
    video.dispatchEvent(menu);
    expect(menu.defaultPrevented).toBe(true);

    video.dispatchEvent(new Event('error'));
    fixture.detectChanges();
    expect(textOf(el)).toContain('recaps.cannotPlay');
    fixture.componentRef.setInput('recap', recap({ id: 6, poster_url: null }));
    fixture.detectChanges();
    expect(textOf(el)).not.toContain('recaps.cannotPlay');
  });
});
