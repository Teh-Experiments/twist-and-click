import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmToggleGroupImports } from '../index';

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

describe('HlmToggleGroupItem', () => {
  it("takes the group's look, else its own, and turns on when pressed", () => {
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
});
