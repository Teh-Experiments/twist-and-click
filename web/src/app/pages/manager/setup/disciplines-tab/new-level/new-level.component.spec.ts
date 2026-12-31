import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { SetupApiService } from '../../../../../core/setup-api.service';
import {
  later,
  mockNotify,
  mockService,
  provideTestApp,
  settle,
  submit,
  textOf,
  UNUSED,
} from '../../../../../../testing/providers';
import { NewLevelComponent } from './new-level.component';

describe('NewLevelComponent', () => {
  async function render() {
    const api = mockService(SetupApiService, { createLevel: UNUSED });
    const notify = mockNotify();
    TestBed.configureTestingModule({
      imports: [NewLevelComponent],
      providers: [provideTestApp(), api.provider, notify.provider],
    });
    const fixture = TestBed.createComponent(NewLevelComponent);
    fixture.componentRef.setInput('disciplineId', 1);
    const added = vi.fn();
    fixture.componentInstance.added.subscribe(added);
    fixture.detectChanges();
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const input = el.querySelector<HTMLInputElement>('input')!;
    const type = (value: string) => {
      input.value = value;
      input.dispatchEvent(new Event('input'));
      fixture.detectChanges();
    };
    const button = () => el.querySelector<HTMLButtonElement>('button')!;
    return { fixture, el, api: api.mock, notify: notify.mock, added, input, type, button };
  }

  it('adds a level and clears the box, but not an empty one', async () => {
    const { fixture, el, api, added, input, type, button } = await render();
    expect(button().disabled).toBe(true);
    type('   ');
    expect(button().disabled).toBe(true);
    submit(el);
    await settle(fixture);
    expect(api.createLevel).not.toHaveBeenCalled();
    type(' Advanced ');
    expect(button().disabled).toBe(false);
    submit(el);
    await settle(fixture);
    expect(api.createLevel).toHaveBeenCalledWith(1, 'Advanced');
    expect(added).toHaveBeenCalled();
    expect(input.value).toBe('');
  });

  it('keeps the next name, typed while the first is being added', async () => {
    const { fixture, el, api, input, type } = await render();
    const saving = later();
    api.createLevel.mockReturnValueOnce(saving.promise);
    type('Advanced');
    submit(el);
    type('Masters');
    saving.resolve(UNUSED);
    await settle(fixture);
    expect(input.value).toBe('Masters');
  });

  it('keeps the new level name when adding it fails', async () => {
    const { fixture, el, api, notify, added, input, type } = await render();
    api.createLevel.mockRejectedValueOnce(new Error('taken'));
    type('Advanced');
    submit(el);
    await settle(fixture);
    expect(notify.error).toHaveBeenCalled();
    expect(added).not.toHaveBeenCalled();
    expect(input.value).toBe('Advanced');
    api.createLevel.mockRejectedValueOnce(
      new HttpErrorResponse({ status: 422, error: { errors: { name: ['Already there'] } } }),
    );
    type('Advanced!');
    submit(el);
    await settle(fixture);
    expect(textOf(el)).toContain('Already there');
  });
});
