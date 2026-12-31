import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmToggleGroup, HlmToggleGroupImports, injectHlmToggleGroup } from './index';

@Component({
  imports: [HlmToggleGroup],
  template: ` <div hlmToggleGroup class="mine"></div> `,
})
class Parts {}

@Component({
  imports: [HlmToggleGroupImports],
  template: `<hlm-toggle-group type="single" variant="outline" size="sm" [spacing]="1">
      <button hlmToggleGroupItem value="day" class="test-extra">Day</button>
      <button hlmToggleGroupItem value="week">Week</button>
    </hlm-toggle-group>
    <hlm-toggle-group type="single" [variant]="null" [size]="null">
      <button hlmToggleGroupItem value="a" variant="outline" size="lg">A</button>
    </hlm-toggle-group>`,
})
class Host {}

@Component({
  selector: 'test-child',
  template: '',
})
class Child {
  readonly group = injectHlmToggleGroup();
}

@Component({
  imports: [HlmToggleGroup, Child],
  template: '<hlm-toggle-group size="sm"><test-child /></hlm-toggle-group>',
})
class TokenHost {}

describe('HlmToggleGroup', () => {
  it('gives each part its look, and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Parts);
    fixture.detectChanges();
    const parts: Element[] = [...fixture.nativeElement.querySelectorAll('.mine')];
    expect(parts.map((part) => part.getAttribute('data-slot'))).toEqual(['toggle-group']);
    // None is left with just that.
    const plain = parts.filter((part) => part.classList.length === 1);
    expect(plain.map((part) => part.getAttribute('data-slot'))).toEqual([]);
  });

  it("HlmToggleGroupItem takes the group's look, else its own, and turns on when pressed", () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const [day, week, own] = fixture.nativeElement.querySelectorAll('button');
    expect(day.getAttribute('data-variant')).toBe('outline');
    expect(day.getAttribute('data-size')).toBe('sm');
    expect(day.getAttribute('data-spacing')).toBe('1');
    expect(day.classList).toContain('test-extra');
    expect(own.getAttribute('data-variant')).toBe('outline');
    expect(own.getAttribute('data-size')).toBe('lg');
    week.click();
    fixture.detectChanges();
    expect(week.getAttribute('data-state')).toBe('on');
    expect(day.getAttribute('data-state')).toBe('off');
  });

  it('toggle group token gives the items inside a toggle group that group', () => {
    const fixture = TestBed.createComponent(TokenHost);
    fixture.detectChanges();
    const child = fixture.debugElement.children[0].children[0].componentInstance as Child;
    expect(child.group).toBeInstanceOf(HlmToggleGroup);
    expect(child.group.size()).toBe('sm');
  });
});
