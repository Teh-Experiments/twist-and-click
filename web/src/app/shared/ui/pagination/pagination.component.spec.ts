import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideTestApp, textOf } from '../../../../testing/providers';
import { PaginationComponent } from './pagination.component';

@Component({
  imports: [PaginationComponent],
  template: `<app-pagination [total]="total()" [pageSize]="10" [(page)]="page" />`,
})
class Host {
  readonly total = signal(95);
  readonly page = signal(1);
}

async function render() {
  TestBed.configureTestingModule({ providers: provideTestApp() });
  const fixture = TestBed.createComponent(Host);
  await fixture.whenStable();
  const el = fixture.nativeElement as HTMLElement;
  const label = (b: Element) => b.getAttribute('aria-label') ?? '';
  const buttons = () => [...el.querySelectorAll<HTMLButtonElement>('nav button')];
  const press = async (name: string) => {
    buttons()
      .find((b) => label(b) === name)!
      .click();
    await fixture.whenStable();
  };
  return { fixture, host: fixture.componentInstance, el, buttons, label, press };
}

describe('PaginationComponent', () => {
  it('says which rows are shown and offers the first, last and nearby pages', async () => {
    const { el, buttons, label } = await render();
    expect(textOf(el)).toContain('pagination.range');
    expect(buttons().map(label)).toEqual([
      'pagination.previous',
      'pagination.page',
      'pagination.page',
      'pagination.page',
      'pagination.next',
    ]);
    expect(buttons().map((b) => b.textContent!.trim())).toEqual(['', '1', '2', '10', '']);
    expect(buttons()[0].disabled).toBe(true);
    expect(buttons()[1].getAttribute('aria-current')).toBe('page');
    expect(textOf(el)).toContain('…');
  });

  it('moves with the arrows and the page buttons, and stops at the ends', async () => {
    const { host, el, press, fixture } = await render();
    await press('pagination.next');
    expect(host.page()).toBe(2);
    const ten = [...el.querySelectorAll<HTMLButtonElement>('nav button')].find(
      (b) => b.textContent!.trim() === '10',
    )!;
    ten.click();
    await fixture.whenStable();
    expect(host.page()).toBe(10);
    expect(el.querySelector<HTMLButtonElement>('[aria-label="pagination.next"]')!.disabled).toBe(
      true,
    );
    await press('pagination.previous');
    expect(host.page()).toBe(9);
  });

  it('stays inside the list when it shrinks, and hides the buttons for a single page', async () => {
    const { host, el, fixture } = await render();
    host.page.set(9);
    host.total.set(15);
    await fixture.whenStable();
    expect(el.querySelector('nav [aria-current="page"]')!.textContent!.trim()).toBe('2');
    host.total.set(4);
    await fixture.whenStable();
    expect(el.querySelector('nav')).toBeNull();
    host.total.set(0);
    await fixture.whenStable();
    expect(textOf(el)).toContain('pagination.range');
  });
});
