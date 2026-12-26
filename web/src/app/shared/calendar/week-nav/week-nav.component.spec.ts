import { Component } from '@angular/core';
import { clickButton, renderHost } from '../../../../testing/providers';
import { WeekNavComponent } from './week-nav.component';

@Component({
  imports: [WeekNavComponent],
  template: `<app-week-nav (move)="moves.push($event)" (today)="todays = todays + 1" />`,
})
class Host {
  moves: number[] = [];
  todays = 0;
}

describe('WeekNavComponent', () => {
  it('moves a week back or on, or back to this week', () => {
    const { el, host } = renderHost(Host);
    clickButton(el, 'calendar.previous');
    clickButton(el, 'calendar.next');
    clickButton(el, 'calendar.today');
    expect(host.moves).toEqual([-7, 7]);
    expect(host.todays).toBe(1);
  });
});
