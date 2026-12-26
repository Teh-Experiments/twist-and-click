import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmTabsImports } from '../../index';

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
class Host {}

describe('HlmTabsPaginatedList', () => {
  it('puts the tabs in a scrolling row between two arrows, hidden while everything fits', () => {
    const fixture = TestBed.createComponent(Host);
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
