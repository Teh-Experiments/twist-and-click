import { Routes } from '@angular/router';
import { authGuard, guestGuard, homeRedirectGuard, roleGuard } from './core/auth.guard';
import { installedGuard, notInstalledGuard } from './core/install.guard';
import { studentRoutes } from './pages/student/student.routes';

/** The app's pages. A `title` is a translation key, shown with the school's name (PageTitleService). */
export const routes: Routes = [
  {
    path: 'install',
    title: 'auth.title.install',
    canActivate: [notInstalledGuard],
    loadComponent: () =>
      import('./pages/install/install.component').then((m) => m.InstallComponent),
  },
  {
    path: '',
    canActivate: [installedGuard],
    children: [
      {
        path: 'login',
        title: 'auth.title.login',
        canActivate: [guestGuard],
        loadComponent: () =>
          import('./pages/auth/login/login.component').then((m) => m.LoginComponent),
      },
      {
        path: 'forgot-password',
        title: 'auth.title.forgot',
        canActivate: [guestGuard],
        loadComponent: () =>
          import('./pages/auth/forgot-password/forgot-password.component').then(
            (m) => m.ForgotPasswordComponent,
          ),
      },
      {
        path: 'reset-password',
        title: 'auth.title.reset',
        loadComponent: () =>
          import('./pages/auth/reset-password/reset-password.component').then(
            (m) => m.ResetPasswordComponent,
          ),
      },
      {
        path: '',
        canActivate: [authGuard],
        loadComponent: () => import('./layout/shell/shell.component').then((m) => m.ShellComponent),
        children: [
          {
            path: 'manager',
            canActivate: [roleGuard('manager')],
            children: [
              {
                path: '',
                title: 'nav.dashboard',
                loadComponent: () =>
                  import('./pages/manager/home/manager-home.component').then(
                    (m) => m.ManagerHomeComponent,
                  ),
              },
              // The weekly timetable is now part of the calendar.
              { path: 'timetable', redirectTo: 'calendar' },
              {
                path: 'calendar',
                title: 'nav.calendar',
                loadComponent: () =>
                  import('./pages/manager/calendar/calendar.component').then(
                    (m) => m.CalendarComponent,
                  ),
              },
              {
                path: 'setup',
                title: 'nav.setup',
                loadComponent: () =>
                  import('./pages/manager/setup/setup.component').then((m) => m.SetupComponent),
              },
              {
                path: 'students',
                title: 'nav.students',
                loadComponent: () =>
                  import('./pages/manager/students/students.component').then(
                    (m) => m.StudentsComponent,
                  ),
              },
              {
                path: 'students/:id',
                title: 'nav.students',
                loadComponent: () =>
                  import('./pages/manager/students/student-detail/student-detail.component').then(
                    (m) => m.StudentDetailComponent,
                  ),
              },
              {
                path: 'enrolments/term-change',
                title: 'termChange.title',
                loadComponent: () =>
                  import('./pages/manager/enrolments/term-change/term-change.component').then(
                    (m) => m.TermChangeComponent,
                  ),
              },
              {
                path: 'enrolments',
                title: 'nav.enrolments',
                loadComponent: () =>
                  import('./pages/manager/enrolments/enrolments.component').then(
                    (m) => m.EnrolmentsComponent,
                  ),
              },
              {
                path: 'sessions/:id',
                title: 'nav.calendar',
                loadComponent: () =>
                  import('./pages/manager/sessions/session-detail.component').then(
                    (m) => m.SessionDetailComponent,
                  ),
              },
              {
                path: 'events',
                title: 'nav.events',
                loadComponent: () =>
                  import('./pages/manager/events/manager-events.component').then(
                    (m) => m.ManagerEventsComponent,
                  ),
              },
              {
                path: 'events/new',
                title: 'nav.events',
                loadComponent: () =>
                  import('./pages/manager/events/event-edit/event-edit.component').then(
                    (m) => m.EventEditComponent,
                  ),
              },
              {
                path: 'events/:id',
                title: 'nav.events',
                loadComponent: () =>
                  import('./pages/manager/events/event-edit/event-edit.component').then(
                    (m) => m.EventEditComponent,
                  ),
              },
              {
                path: 'stats',
                title: 'nav.stats',
                loadComponent: () =>
                  import('./pages/manager/stats/stats.component').then((m) => m.StatsComponent),
              },
              {
                path: 'stats/classes/:id',
                title: 'nav.stats',
                loadComponent: () =>
                  import('./pages/manager/stats/class-stats/class-stats.component').then(
                    (m) => m.ClassStatsComponent,
                  ),
              },
              {
                path: 'settings',
                title: 'nav.settings',
                loadComponent: () =>
                  import('./pages/manager/settings/settings.component').then(
                    (m) => m.SettingsComponent,
                  ),
              },
            ],
          },
          {
            path: 'teacher',
            canActivate: [roleGuard('teacher')],
            children: [
              {
                path: '',
                title: 'nav.home',
                loadComponent: () =>
                  import('./pages/teacher/home/teacher-home.component').then(
                    (m) => m.TeacherHomeComponent,
                  ),
              },
              {
                path: 'calendar',
                title: 'nav.calendar',
                loadComponent: () =>
                  import('./pages/teacher/calendar/teacher-calendar.component').then(
                    (m) => m.TeacherCalendarComponent,
                  ),
              },
              {
                path: 'sessions/:id',
                title: 'nav.calendar',
                loadComponent: () =>
                  import('./pages/teacher/session/teacher-session.component').then(
                    (m) => m.TeacherSessionComponent,
                  ),
              },
              {
                path: 'events',
                title: 'nav.events',
                loadComponent: () =>
                  import('./pages/events/events.component').then((m) => m.EventsComponent),
              },
              {
                path: 'events/:id',
                title: 'nav.events',
                loadComponent: () =>
                  import('./pages/events/event-detail/event-detail.component').then(
                    (m) => m.EventDetailComponent,
                  ),
              },
            ],
          },
          {
            path: 'student',
            canActivate: [roleGuard('student')],
            children: studentRoutes,
          },
          {
            path: 'notices',
            title: 'notices.title',
            loadComponent: () =>
              import('./pages/notices/notices.component').then((m) => m.NoticesComponent),
          },
          {
            path: 'profile',
            title: 'nav.profile',
            loadComponent: () =>
              import('./pages/profile/profile.component').then((m) => m.ProfileComponent),
          },
          { path: '', pathMatch: 'full', canActivate: [homeRedirectGuard], children: [] },
        ],
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
