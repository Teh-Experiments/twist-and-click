import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { Router, TitleStrategy, provideRouter } from '@angular/router';
import { TranslateService, provideTranslateService } from '@ngx-translate/core';
import { firstValueFrom } from 'rxjs';
import { PageTitleService } from './page-title.service';
import { SessionService } from './session.service';

@Component({ template: '' })
class PageComponent {}

describe('PageTitleService', () => {
  it('says the page and the school, in the language and with the name of the moment', async () => {
    const school = signal<{ name: string } | null>(null);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'stats', title: 'nav.stats', component: PageComponent },
          { path: 'plain', component: PageComponent },
        ]),
        provideTranslateService(),
        { provide: SessionService, useValue: { school } },
        { provide: TitleStrategy, useExisting: PageTitleService },
      ],
    });
    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('en', { nav: { stats: 'Statistics' } });
    translate.setTranslation('es', { nav: { stats: 'Estadísticas' } });
    await firstValueFrom(translate.use('en'));
    const title = () => {
      TestBed.tick();
      return TestBed.inject(Title).getTitle();
    };

    await TestBed.inject(Router).navigateByUrl('/stats');
    expect(title()).toBe('Statistics · Twist and Click');
    school.set({ name: 'Swing School' });
    expect(title()).toBe('Statistics · Swing School');
    await firstValueFrom(translate.use('es'));
    expect(title()).toBe('Estadísticas · Swing School');
    await TestBed.inject(Router).navigateByUrl('/plain');
    expect(title()).toBe('Swing School');
  });
});
