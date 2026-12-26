import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { HlmToggleGroup } from './hlm-toggle-group.directive';
import { injectHlmToggleGroup } from './hlm-toggle-group.token';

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
class Host {}

describe('toggle group token', () => {
  it('gives the items inside a toggle group that group', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const child = fixture.debugElement.children[0].children[0].componentInstance as Child;
    expect(child.group).toBeInstanceOf(HlmToggleGroup);
    expect(child.group.size()).toBe('sm');
  });
});
