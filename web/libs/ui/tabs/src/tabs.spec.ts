import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmTabsImports } from './index';

@Component({
  imports: [HlmTabsImports],
  template: `<hlm-tabs [tab]="tab()" (tabActivated)="tab.set($event)">
    <hlm-tabs-list variant="line" class="test-extra" aria-label="Views">
      <button hlmTabsTrigger="day" class="test-extra">Day</button>
      <button hlmTabsTrigger="week">Week</button>
    </hlm-tabs-list>
    <div hlmTabsContent="day" class="test-extra">Today</div>
    <div hlmTabsContent="week">
      <ng-template hlmTabsContentLazy><p class="lazy">This week</p></ng-template>
    </div>
  </hlm-tabs>`,
})
class Host {
  readonly tab = signal('day');
}

function render() {
  const fixture = TestBed.createComponent(Host);
  fixture.detectChanges();
  const el: HTMLElement = fixture.nativeElement;
  const pick = (text: string) => {
    [...el.querySelectorAll<HTMLButtonElement>('button')]
      .find((b) => b.textContent === text)!
      .click();
    fixture.detectChanges();
  };
  return { fixture, host: fixture.componentInstance, el, pick };
}

@Component({
  imports: [HlmTabsImports],
  template: `<hlm-tabs tab="a">
    <hlm-paginated-tabs-list tabListClass="test-extra" paginationButtonClass="test-arrow">
      <button hlmTabsTrigger="a">A</button>
      <button hlmTabsTrigger="b">B</button>
    </hlm-paginated-tabs-list>
    <div hlmTabsContent="a">A</div>
    <div hlmTabsContent="b">B</div>
  </hlm-tabs>`,
})
class PaginatedListHost {}

describe('HlmTabs', () => {
  it('HlmTabsContentLazy renders its content only once its tab opens', () => {
    const { el, pick } = render();
    expect(el.querySelector('.lazy')).toBeNull();
    pick('Week');
    expect(el.querySelector('.lazy')!.textContent).toBe('This week');
  });

  it("HlmTabsContent shows only the open tab's panel", () => {
    const { el, pick } = render();
    const [day, week] = el.querySelectorAll<HTMLElement>('[data-slot="tabs-content"]');
    expect(day.getAttribute('role')).toBe('tabpanel');
    expect(day.classList).toContain('test-extra');
    expect(day.hidden).toBe(false);
    expect(week.hidden).toBe(true);
    pick('Week');
    expect(day.hidden).toBe(true);
    expect(week.hidden).toBe(false);
  });

  it('HlmTabsList is the row of tabs, in the look it is given', () => {
    const { el } = render();
    const list = el.querySelector<HTMLElement>('[data-slot="tabs-list"]')!;
    expect(list.getAttribute('role')).toBe('tablist');
    expect(list.getAttribute('data-variant')).toBe('line');
    expect(list.classList).toContain('bg-transparent');
    expect(list.classList).toContain('test-extra');
  });

  it('HlmTabsTrigger is a tab that shows when it is the open one', () => {
    const { el, pick } = render();
    const [day, week] = el.querySelectorAll<HTMLElement>('[data-slot="tabs-trigger"]');
    expect(day.getAttribute('role')).toBe('tab');
    expect(day.classList).toContain('test-extra');
    expect(day.getAttribute('aria-selected')).toBe('true');
    pick('Week');
    expect(week.getAttribute('aria-selected')).toBe('true');
    expect(day.getAttribute('aria-selected')).toBe('false');
  });

  it('HlmTabs holds the open tab and says when another one is picked', () => {
    const { host, el, pick } = render();
    const tabs = el.querySelector<HTMLElement>('[data-slot="tabs"]')!;
    expect(tabs.classList).toContain('group/tabs');
    expect(tabs.getAttribute('data-orientation')).toBe('horizontal');
    pick('Week');
    expect(host.tab()).toBe('week');
  });

  it('HlmTabsPaginatedList puts the tabs in a scrolling row between two arrows, hidden while everything fits', () => {
    const fixture = TestBed.createComponent(PaginatedListHost);
    fixture.detectChanges();
    const el: HTMLElement = fixture.nativeElement;
    const list = el.querySelector<HTMLElement>('[data-slot="tabs-paginated-list"]')!;
    expect(list.querySelector('[role="tablist"] .test-extra')!.textContent).toContain('A');
    const arrows = list.querySelectorAll<HTMLButtonElement>('[data-pagination]');
    expect(arrows).toHaveLength(2);
    expect(arrows[0].classList).toContain('test-arrow');
    expect(arrows[0].classList).toContain('hidden');
    arrows[1].click();
    arrows[1].dispatchEvent(new MouseEvent('mousedown', { button: 0 }));
    arrows[1].dispatchEvent(new Event('touchend'));
    fixture.detectChanges();
    list
      .querySelector('[role="tablist"]')!
      .parentElement!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    expect(el.querySelectorAll('[data-slot="tabs-trigger"]')).toHaveLength(2);
  });
});
