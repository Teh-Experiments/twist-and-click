import { TestBed } from '@angular/core/testing';
import { SessionVisitor } from '../../../../core/school.model';
import { visitor } from '../../../../../testing/fixtures';
import { clickButton, provideTestApp, textOf } from '../../../../../testing/providers';
import { RosterVisitorComponent } from './roster-visitor.component';

describe('RosterVisitorComponent', () => {
  function render(over: Partial<SessionVisitor> = {}, inputs: Record<string, unknown> = {}) {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      imports: [RosterVisitorComponent],
      providers: [provideTestApp()],
    });
    const fixture = TestBed.createComponent(RosterVisitorComponent);
    fixture.componentRef.setInput('visitor', visitor(over));
    fixture.componentRef.setInput('classPrice', 12);
    for (const [k, v] of Object.entries(inputs)) fixture.componentRef.setInput(k, v);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    return {
      el,
      component: fixture.componentInstance,
      price: el.querySelector<HTMLButtonElement>('[data-testid=visitor-price]'),
    };
  }

  it('shows their name and note, and passes on taking them off', () => {
    const { el, component } = render({ note: 'From Lisbon' });
    const remove = vi.fn();
    component.remove.subscribe(remove);
    expect(textOf(el)).toContain('Inês Duarte');
    expect(textOf(el)).toContain('visitors.badge');
    expect(textOf(el)).toContain('From Lisbon');
    clickButton(el, 'visitors.remove');
    expect(remove).toHaveBeenCalledTimes(1);
  });

  it('shows a manager what they pay: their own price, else the one of the class', () => {
    expect(textOf(render({ price: 9 }).price!)).toContain('9');
    expect(textOf(render({ price: 0 }).price!)).toContain('0');
    expect(textOf(render().price!)).toContain('12');
    const { price, component } = render({}, { classPrice: null });
    expect(textOf(price!)).toContain('visitors.noPrice');
    const change = vi.fn();
    component.changePrice.subscribe(change);
    price!.click();
    expect(change).toHaveBeenCalledTimes(1);
  });

  it('shows a teacher no price, and the button only for those they added', () => {
    const other = render({}, { teacher: true });
    expect(other.price).toBeNull();
    expect(other.el.querySelector('button')).toBeNull();
    expect(render({ mine: true }, { teacher: true }).el.querySelector('button')).not.toBeNull();
  });
});
