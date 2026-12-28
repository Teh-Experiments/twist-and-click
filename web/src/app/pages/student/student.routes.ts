import { Routes } from '@angular/router';

/** The students' pages, under /student. */
export const studentRoutes: Routes = [
  {
    path: '',
    title: 'nav.home',
    loadComponent: () =>
      import('./calendar/student-calendar.component').then((m) => m.StudentCalendarComponent),
  },
  {
    path: 'classes',
    title: 'nav.myClasses',
    loadComponent: () =>
      import('./classes/student-classes.component').then((m) => m.StudentClassesComponent),
  },
  {
    path: 'classes/:id',
    title: 'nav.myClasses',
    loadComponent: () =>
      import('./classes/class-page/class-page.component').then((m) => m.ClassPageComponent),
  },
  {
    path: 'absences',
    title: 'nav.myAbsences',
    loadComponent: () =>
      import('./absences/student-absences.component').then((m) => m.StudentAbsencesComponent),
  },
  {
    path: 'recaps',
    title: 'nav.recaps',
    loadComponent: () =>
      import('./recaps/student-recaps.component').then((m) => m.StudentRecapsComponent),
  },
  {
    path: 'recaps/:id',
    title: 'nav.recaps',
    loadComponent: () =>
      import('./recaps/recap-page/recap-page.component').then((m) => m.RecapPageComponent),
  },
  {
    path: 'board',
    title: 'nav.board',
    loadComponent: () =>
      import('./board/student-board.component').then((m) => m.StudentBoardComponent),
  },
  {
    path: 'spots',
    title: 'nav.openSpots',
    loadComponent: () =>
      import('./spots/student-spots.component').then((m) => m.StudentSpotsComponent),
  },
  {
    path: 'progress',
    title: 'nav.progress',
    loadComponent: () =>
      import('./progress/student-progress.component').then((m) => m.StudentProgressComponent),
  },
  {
    path: 'events',
    title: 'nav.events',
    loadComponent: () => import('../events/events.component').then((m) => m.EventsComponent),
  },
  {
    path: 'events/:id',
    title: 'nav.events',
    loadComponent: () =>
      import('../events/event-detail/event-detail.component').then((m) => m.EventDetailComponent),
  },
];
