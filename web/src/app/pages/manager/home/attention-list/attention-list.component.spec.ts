import { TestBed } from '@angular/core/testing';
import { provideTestApp, textOf } from '../../../../../testing/providers';
import { AttentionItem } from '../manager-home.service';
import { AttentionListComponent } from './attention-list.component';

describe('AttentionListComponent', () => {
  const item = (n: number, over: Partial<AttentionItem> = {}): AttentionItem => ({
    tone: 'warning',
    icon: 'iconoirClock',
    text: `Row ${n}`,
    link: ['/manager/sessions', n],
    ...over,
  });

  function render(items: AttentionItem[]) {
    TestBed.configureTestingModule({
      imports: [AttentionListComponent],
      providers: [provideTestApp()],
    });
    const fixture = TestBed.createComponent(AttentionListComponent);
    fixture.componentRef.setInput('items', items);
    fixture.detectChanges();
    return { fixture, el: fixture.nativeElement as HTMLElement };
  }

  it('says that all is well when nothing needs attention', () => {
    const { el } = render([]);
    expect(textOf(el)).toContain('dashboard.allGood');
    expect(el.querySelector('li')).toBeNull();
  });

  it('links each row and wraps its details instead of cutting them', () => {
    const { el } = render([item(1, { tone: 'danger', detail: 'Leaders short: 1' })]);
    expect(el.querySelector('a')!.getAttribute('href')).toBe('/manager/sessions/1');
    const detail = el.querySelector<HTMLElement>('.line-clamp-3')!;
    expect(textOf(detail)).toBe('Leaders short: 1');
    expect(detail.className).not.toContain('truncate');
    expect(el.querySelector('[data-testid="more-attention"]')).toBeNull();
  });

  it('shows five rows, and the rest when asked', () => {
    const { fixture, el } = render([1, 2, 3, 4, 5, 6, 7].map((n) => item(n)));
    expect(el.querySelectorAll('li')).toHaveLength(5);
    const more = el.querySelector<HTMLButtonElement>('[data-testid="more-attention"]')!;
    expect(textOf(more)).toContain('dashboard.moreAttention');
    more.click();
    fixture.detectChanges();
    expect(el.querySelectorAll('li')).toHaveLength(7);
    expect(textOf(more)).toContain('dashboard.lessAttention');
    expect(more.getAttribute('aria-expanded')).toBe('true');
  });
});
