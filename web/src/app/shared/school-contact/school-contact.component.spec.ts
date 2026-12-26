import { TestBed } from '@angular/core/testing';
import { ActivatedRoute } from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import { SchoolContact } from '../../core/session.model';
import { SessionService } from '../../core/session.service';
import { studentUser } from '../../../testing/fixtures';
import { provideTestApp, settle, textOf } from '../../../testing/providers';
import { SchoolContactComponent } from './school-contact.component';

describe('SchoolContactComponent', () => {
  const both = { phone: '+34 600 12-34-56', email: 'hola@example.com' };
  const scroll = vi.fn();

  beforeEach(() => {
    scroll.mockClear();
    Element.prototype.scrollIntoView = scroll;
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        disconnect() {}
      },
    );
  });
  afterEach(() => vi.unstubAllGlobals());

  async function render(contact: SchoolContact | null, card = false, at: string | null = null) {
    const fragment = new BehaviorSubject(at);
    TestBed.configureTestingModule({
      imports: [SchoolContactComponent],
      providers: [
        provideTestApp(),
        { provide: ActivatedRoute, useValue: { snapshot: { fragment: at }, fragment } },
      ],
    });
    const session = TestBed.inject(SessionService);
    session.user.set(studentUser);
    session.school.set({ name: 'Swing', timezone: 'Europe/Madrid', locale: 'es', contact });
    const fixture = TestBed.createComponent(SchoolContactComponent);
    fixture.componentRef.setInput('card', card);
    fixture.detectChanges();
    await settle(fixture);
    return { el: fixture.nativeElement as HTMLElement, fragment };
  }

  const links = (el: HTMLElement) =>
    [...el.querySelectorAll('a')].map((a) => a.getAttribute('href'));

  it('calls and writes from one line', async () => {
    const { el } = await render(both);
    expect(links(el)).toEqual(['tel:+34600123456', 'mailto:hola@example.com']);
    expect(textOf(el)).toContain('contact.line');
    expect(el.querySelector('section')).toBeNull();
  });

  it('is a card on the profile, with only what the school gave', async () => {
    const { el } = await render({ phone: null, email: 'hola@example.com' }, true);
    expect(textOf(el)).toContain('contact.title');
    expect(links(el)).toEqual(['mailto:hola@example.com']);
    expect(scroll).not.toHaveBeenCalled();
  });

  it('comes into view for a link to #contact, also from the page itself', async () => {
    const { fragment } = await render(both, true, 'contact');
    expect(scroll).toHaveBeenCalled();
    scroll.mockClear();
    fragment.next('calendar');
    expect(scroll).not.toHaveBeenCalled();
    fragment.next('contact');
    expect(scroll).toHaveBeenCalled();
  });

  it('is nothing when the school gave neither', async () => {
    const { el, fragment } = await render(null, true);
    expect(textOf(el).trim()).toBe('');
    fragment.next('contact');
    expect(scroll).not.toHaveBeenCalled();
  });
});
