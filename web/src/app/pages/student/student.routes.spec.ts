import { studentRoutes } from './student.routes';

describe('studentRoutes', () => {
  it('has a page with a title at each address', async () => {
    expect(studentRoutes.map((r) => r.path)).toEqual([
      '',
      'classes',
      'classes/:id',
      'absences',
      'recaps',
      'recaps/:id',
      'board',
      'spots',
      'progress',
      'events',
      'events/:id',
    ]);
    for (const route of studentRoutes) {
      expect(route.title).toBeTruthy();
      const page = await (route.loadComponent as () => Promise<unknown>)();
      expect(typeof page).toBe('function');
    }
  });
});
