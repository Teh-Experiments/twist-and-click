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

describe('HlmTabsContent', () => {
  it("shows only the open tab's panel", () => {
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
});
