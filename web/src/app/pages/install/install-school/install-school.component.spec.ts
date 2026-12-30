import { TestBed } from '@angular/core/testing';
import { LanguageService } from '../../../core/language.service';
import {
  choose,
  clickButton,
  fill,
  optionsOf,
  provideTestApp,
  settle,
  submit,
  textOf,
} from '../../../../testing/providers';
import { InstallSchool, InstallSchoolComponent } from './install-school.component';

const EMPTY: InstallSchool = {
  school_name: '',
  timezone: 'Europe/Madrid',
  locale: null,
  manager_name: '',
  manager_email: '',
  demo_data: false,
  demo_school: 'swingeando',
  manager_password: '',
};

describe('InstallSchoolComponent', () => {
  async function render(install = vi.fn().mockResolvedValue(undefined)) {
    TestBed.configureTestingModule({
      imports: [InstallSchoolComponent],
      providers: [provideTestApp()],
    });
    const fixture = TestBed.createComponent(InstallSchoolComponent);
    fixture.componentRef.setInput('school', EMPTY);
    fixture.componentRef.setInput('install', install);
    fixture.componentRef.setInput(
      'languages',
      TestBed.inject(LanguageService).available.map((l) => ({ value: l.code, label: l.label })),
    );
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const type = () => {
      fill(el, '#in-school', 'Swing Lab');
      fill(el, '#in-mname', 'Ana Gil');
      fill(el, '#in-memail', 'ana@example.com');
      fill(el, '#in-mpass', 'Long-enough-1');
    };
    return { fixture, el, type, install, school: () => fixture.componentInstance.school() };
  }

  it("gives the school the wizard's language until another is picked", async () => {
    const { fixture, el, school } = await render();
    const language = TestBed.inject(LanguageService);
    language.current.set('de');
    await settle(fixture);
    expect(textOf(el.querySelector('#in-locale')!)).toContain('Deutsch');
    expect(school().locale).toBeNull();
    choose(el, '#in-locale', 'English');
    language.current.set('fr');
    await settle(fixture);
    expect(textOf(el.querySelector('#in-locale')!)).toContain('English');
    expect(school().locale).toBe('en');
  });

  it('can load another example school', async () => {
    const { fixture, el, school } = await render();
    expect(el.querySelector('#in-demo-school')).toBeNull();
    el.querySelector<HTMLElement>('#in-demo')!.click();
    await settle(fixture);
    expect(optionsOf(el, '#in-demo-school')).toEqual([
      'install.demoSchools.swingeando',
      'install.demoSchools.bosque',
      'install.demoSchools.cabaret',
    ]);
    choose(el, '#in-demo-school', 'install.demoSchools.cabaret');
    expect(school()).toMatchObject({ demo_data: true, demo_school: 'cabaret' });
  });

  it('installs once everything is filled in, and goes back', async () => {
    const { fixture, el, type, install, school } = await render();
    const back = vi.fn();
    fixture.componentInstance.back.subscribe(back);
    submit(el);
    await settle(fixture);
    expect(install).not.toHaveBeenCalled();
    type();
    submit(el);
    await settle(fixture);
    expect(install).toHaveBeenCalledTimes(1);
    expect(school()).toMatchObject({ school_name: 'Swing Lab', manager_email: 'ana@example.com' });
    clickButton(el, 'common.back');
    expect(back).toHaveBeenCalledTimes(1);
  });
});
