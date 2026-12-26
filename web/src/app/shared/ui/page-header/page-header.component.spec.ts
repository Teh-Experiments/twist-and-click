import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { renderHost, textOf } from '../../../../testing/providers';
import { PreviousPageService } from '../../../core/previous-page.service';
import { PageHeaderComponent } from './page-header.component';

@Component({
  imports: [PageHeaderComponent],
  template: `<app-page-header title="Students" [subtitle]="sub()" [back]="back()">
    <button>Add</button>
  </app-page-header>`,
})
class HeaderHost {
  sub = signal<string | null>('12 active');
  back = signal<string | null>('/manager');
}

describe('PageHeaderComponent', () => {
  it('shows the title, subtitle, back link and actions', () => {
    const { el, host, fixture } = renderHost(HeaderHost);
    expect(el.querySelector('h1')!.textContent!.trim()).toBe('Students');
    expect(textOf(el)).toContain('12 active');
    expect(el.querySelector('a')!.getAttribute('href')).toBe('/manager');
    expect(textOf(el)).toContain('Add');
    host.sub.set(null);
    host.back.set(null);
    fixture.detectChanges();
    expect(el.querySelector('a')).toBeNull();
    expect(textOf(el)).not.toContain('12 active');
    expect(el.querySelector('app-icon-circle')).toBeNull();
  });

  it('shows an icon in a coloured circle when given one', () => {
    @Component({
      imports: [PageHeaderComponent],
      template: '<app-page-header title="Spots" icon="iconoirFlash" tone="peach" />',
    })
    class IconHeaderHost {}
    const { el } = renderHost(IconHeaderHost);
    expect(el.querySelector('app-icon-circle')!.className).toContain('bg-peach-strong');
  });

  it('goes back to the page as it was left', () => {
    const { el, host, fixture } = renderHost(HeaderHost);
    vi.spyOn(TestBed.inject(PreviousPageService), 'queryFor').mockImplementation((path) =>
      path === '/manager/students' ? { term: '6' } : null,
    );
    host.back.set('/manager/students');
    fixture.detectChanges();
    expect(el.querySelector('a')!.getAttribute('href')).toBe('/manager/students?term=6');
  });
});
