import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NoticesService } from '../../../core/notices.service';
import { PushService } from '../../../core/push.service';
import { notice } from '../../../../testing/push.fixtures';
import { provideTestApp, textOf } from '../../../../testing/providers';
import { NoticesBellComponent } from './notices-bell.component';

describe('NoticesBellComponent', () => {
  function render() {
    const fresh = signal([notice()]);
    const lapsed = signal(false);
    TestBed.configureTestingModule({
      imports: [NoticesBellComponent],
      providers: [
        provideTestApp(),
        { provide: NoticesService, useValue: { fresh } },
        { provide: PushService, useValue: { lapsed } },
      ],
    });
    const fixture = TestBed.createComponent(NoticesBellComponent);
    fixture.detectChanges();
    return { fixture, el: fixture.nativeElement as HTMLElement, fresh, lapsed };
  }

  it('leads to the notices, with a dot while there are new ones', () => {
    const { fixture, el, fresh } = render();
    expect(el.querySelector('a')!.getAttribute('href')).toBe('/notices');
    expect(el.querySelector('[data-testid="notices-dot"]')).not.toBeNull();
    expect(textOf(el)).toContain('notices.newCount.one');
    fresh.set([]);
    fixture.detectChanges();
    expect(el.querySelector('[data-testid="notices-dot"]')).toBeNull();
  });

  it('is crossed out, and keeps its dot, when logging out took notifications off', () => {
    const { fixture, el, lapsed } = render();
    const off = () => el.querySelector('[data-testid="bell-off"]');
    expect(off()).toBeNull();
    lapsed.set(true);
    fixture.detectChanges();
    expect(off()).not.toBeNull();
    expect(textOf(el)).toContain('push.lapsed.title');
    expect(el.querySelector('[data-testid="notices-dot"]')).not.toBeNull();
    expect(el.querySelector('a')!.getAttribute('href')).toBe('/notices');
  });
});
