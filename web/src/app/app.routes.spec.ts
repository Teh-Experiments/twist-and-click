import { Route } from '@angular/router';
import es from '../../public/i18n/es.json';
import { routes } from './app.routes';

/** Every route with a page, wherever it sits in the tree. */
function pages(list: Route[]): Route[] {
  return list.flatMap((r) => [...(r.loadComponent ? [r] : []), ...pages(r.children ?? [])]);
}

describe('routes', () => {
  it('loads a component for every page', async () => {
    const all = pages(routes);
    expect(all.length).toBe(37);
    for (const route of all) {
      const component = await (route.loadComponent as () => Promise<unknown>)();
      expect(typeof component).toBe('function');
    }
  });

  it('names every page, with a text there is in the translations', () => {
    for (const route of pages(routes)) {
      // The shell is around the pages, not one of them.
      if (route.children) continue;
      const text = String(route.title)
        .split('.')
        .reduce<unknown>((o, k) => (o as Record<string, unknown>)?.[k], es);
      expect(text, String(route.path)).toEqual(expect.any(String));
    }
  });

  it('opens the calendar from the old weekly timetable address', () => {
    const manager = routes
      .flatMap((r) => r.children ?? [])
      .flatMap((r) => r.children ?? [])
      .find((r) => r.path === 'manager')!;
    expect(manager.children!.find((r) => r.path === 'timetable')!.redirectTo).toBe('calendar');
  });

  it('sends unknown addresses home', () => {
    expect(routes.at(-1)).toEqual({ path: '**', redirectTo: '' });
  });
});
