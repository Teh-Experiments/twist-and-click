import { TestBed } from '@angular/core/testing';
import { LanguageService } from '../../core/language.service';
import { NoticesApiService } from '../../core/notices-api.service';
import { NoticesService } from '../../core/notices.service';
import { SessionService } from '../../core/session.service';
import { studentUser } from '../../../testing/fixtures';
import { notice } from '../../../testing/push.fixtures';
import {
  clickButton,
  mockService,
  provideTestApp,
  settle,
  textOf,
} from '../../../testing/providers';
import { NoticesComponent } from './notices.component';

describe('NoticesComponent', () => {
  async function render(list: Parameters<typeof mockService<NoticesApiService>>[1]) {
    const api = mockService(NoticesApiService, {
      seen: { seen_at: '2026-12-25T12:00:00Z' },
      ...list,
    });
    TestBed.configureTestingModule({
      imports: [NoticesComponent],
      providers: [provideTestApp(), api.provider],
    });
    const session = TestBed.inject(SessionService);
    session.user.set(studentUser);
    session.school.set({ name: 'Swing Lab', timezone: 'Europe/Madrid', locale: 'es' });
    TestBed.inject(LanguageService).current.set('en');
    const fixture = TestBed.createComponent(NoticesComponent);
    fixture.detectChanges();
    await settle(fixture);
    return { fixture, el: fixture.nativeElement as HTMLElement, api: api.mock };
  }

  it('shows the whole of each one, with what the school wrote and its page', async () => {
    const { el, api, fixture } = await render({
      list: {
        data: [
          notice({ note: 'The floor is wet.', path: 'student/spots?session=5' }),
          notice({ id: 2, at: '2026-12-20T10:00:00Z', lines: ['Lindy hop', 'Balboa'] }),
        ],
        seen_at: '2026-12-24T10:00:00Z',
      },
    });
    const [first, second] = [...el.querySelectorAll<HTMLElement>('[data-testid="notice"]')];
    expect(textOf(first)).toContain('The floor is wet.');
    expect(textOf(first)).toContain('notices.new');
    // In the school's time zone.
    expect(first.querySelector('time')!.textContent).toContain('11:00');
    expect(first.querySelector('a')!.getAttribute('href')).toBe('/student/spots?session=5');
    expect(second.querySelectorAll('li')).toHaveLength(2);
    expect(textOf(second)).not.toContain('notices.new');
    // Seen now, but still marked while the page is open.
    expect(api.seen).toHaveBeenCalledTimes(1);
    expect(TestBed.inject(NoticesService).fresh()).toEqual([]);
    fixture.detectChanges();
    expect(textOf(first)).toContain('notices.new');
  });

  it('says so when there is nothing, or when it fails', async () => {
    const list = vi.fn().mockRejectedValueOnce(new Error('offline'));
    list.mockResolvedValue({ data: [], seen_at: null });
    const { fixture, el, api } = await render({ list });
    expect(textOf(el)).not.toContain('notices.none');
    clickButton(el, 'common.tryAgain');
    await settle(fixture);
    expect(textOf(el)).toContain('notices.none');
    expect(api.seen).not.toHaveBeenCalled();
  });
});
