import { Component, signal } from '@angular/core';
import { renderHost, textOf } from '../../../../testing/providers';
import { TicketComponent } from './ticket.component';

@Component({
  imports: [TicketComponent],
  template: `<app-ticket weekday="Fri" day="18" [time]="time()"><p>Lindy hop</p></app-ticket>`,
})
class TicketHost {
  time = signal<string | null>('20:00');
}

describe('TicketComponent', () => {
  it('shows the day and time on the stub and the details beside it', () => {
    const { el, host, fixture } = renderHost(TicketHost);
    expect(textOf(el)).toContain('Fri');
    expect(textOf(el)).toContain('18');
    expect(textOf(el)).toContain('20:00');
    expect(textOf(el)).toContain('Lindy hop');
    host.time.set(null);
    fixture.detectChanges();
    expect(textOf(el)).not.toContain('20:00');
  });
});
