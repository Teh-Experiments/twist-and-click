import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmTabsImports } from '../index';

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

describe('HlmTabsContentLazy', () => {
  it('renders its content only once its tab opens', () => {
    const { el, pick } = render();
    expect(el.querySelector('.lazy')).toBeNull();
    pick('Week');
    expect(el.querySelector('.lazy')!.textContent).toBe('This week');
  });
});
