import { Component } from '@angular/core';
import { ListSkeletonComponent } from './list-skeleton.component';
import { renderHost } from '../../../../testing/providers';

@Component({ imports: [ListSkeletonComponent], template: '<app-list-skeleton [count]="5" />' })
class SkeletonHost {}

describe('ListSkeletonComponent', () => {
  it('shows the given number of placeholder rows', () => {
    const { el } = renderHost(SkeletonHost);
    expect(el.querySelector('app-list-skeleton')!.children.length).toBe(5);
  });
});
