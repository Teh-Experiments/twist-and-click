import { SystemApiService } from '../../core/system-api.service';
import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { SessionService } from '../../core/session.service';
import { manager, studentUser } from '../../../testing/fixtures';
import { clickButton, provideTestApp, settle, textOf } from '../../../testing/providers';
import { UpdatePanelComponent } from './update-panel.component';

describe('UpdatePanelComponent', () => {
  const api = { updateDatabase: vi.fn() };

  async function render(user = manager) {
    TestBed.configureTestingModule({
      imports: [UpdatePanelComponent],
      providers: [provideTestApp(), { provide: SystemApiService, useValue: api }],
    });
    TestBed.inject(SessionService).user.set(user);
    const fixture = TestBed.createComponent(UpdatePanelComponent);
    const reload = vi.spyOn(fixture.componentInstance, 'reload').mockImplementation(() => {});
    fixture.detectChanges();
    return { fixture, el: fixture.nativeElement as HTMLElement, reload };
  }

  beforeEach(() => vi.clearAllMocks());

  it('lets a manager apply the update, then starts again', async () => {
    api.updateDatabase.mockResolvedValue({ applied: ['x'] });
    const { fixture, el, reload } = await render();
    expect(textOf(el)).toContain('update.managerIntro');
    clickButton(el, 'update.run');
    await settle(fixture);
    expect(api.updateDatabase).toHaveBeenCalled();
    expect(reload).toHaveBeenCalled();
  });

  it('shows why the update failed', async () => {
    api.updateDatabase.mockRejectedValue(
      new HttpErrorResponse({ status: 500, error: { message: 'Migration failed' } }),
    );
    const { fixture, el, reload } = await render();
    clickButton(el, 'update.run');
    await settle(fixture);
    expect(el.querySelector('[role="alert"]')!.textContent).toContain('Migration failed');
    expect(reload).not.toHaveBeenCalled();
  });

  it('asks students to come back later', async () => {
    const { el, reload } = await render(studentUser);
    expect(textOf(el)).toContain('update.studentIntro');
    clickButton(el, 'update.retry');
    expect(reload).toHaveBeenCalled();
  });

  it('reloads the page', () => {
    TestBed.configureTestingModule({ providers: [provideTestApp()] });
    const reload = vi.fn();
    vi.stubGlobal('location', { reload });
    TestBed.createComponent(UpdatePanelComponent).componentInstance.reload();
    expect(reload).toHaveBeenCalled();
    vi.unstubAllGlobals();
  });
});
