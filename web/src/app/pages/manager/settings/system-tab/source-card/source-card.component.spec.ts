import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { SystemApiService } from '../../../../../core/system-api.service';
import { SystemInfo } from '../../../../../core/school.model';
import { SessionService } from '../../../../../core/session.service';
import {
  fill,
  later,
  mockNotify,
  mockService,
  provideTestApp,
  settle,
  submit,
  textOf,
  StandIns,
} from '../../../../../../testing/providers';
import { SourceCardComponent } from './source-card.component';

const OURS = 'https://example.com/code';
const OWN = 'https://example.org/school';

describe('SourceCardComponent', () => {
  async function render(
    source: SystemInfo['source'],
    setSource: StandIns<SystemApiService>['setSource'],
  ) {
    const api = mockService(SystemApiService, { setSource });
    const notify = mockNotify();
    TestBed.configureTestingModule({
      imports: [SourceCardComponent],
      providers: [provideTestApp(), api.provider, notify.provider],
    });
    const load = vi.spyOn(TestBed.inject(SessionService), 'load').mockResolvedValue();
    const fixture = TestBed.createComponent(SourceCardComponent);
    fixture.componentRef.setInput('source', source);
    const changed = vi.fn();
    fixture.componentInstance.changed.subscribe(changed);
    fixture.detectChanges();
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const box = el.querySelector<HTMLInputElement>('#st-source')!;
    return { fixture, el, box, api: api.mock, notify: notify.mock, load, changed };
  }

  it("saves the school's own address, for the login page too", async () => {
    const saved = { url: OWN, own: OWN };
    const { fixture, el, box, api, notify, load, changed } = await render(
      { url: OURS, own: null },
      saved,
    );
    expect(box.value).toBe('');
    fill(el, '#st-source', ` ${OWN} `);
    submit(el);
    await settle(fixture);
    expect(api.setSource).toHaveBeenCalledWith(OWN);
    expect(changed).toHaveBeenCalledWith(saved);
    expect(load).toHaveBeenCalled();
    expect(notify.success).toHaveBeenCalledWith('common.saved');
  });

  it('keeps what is typed while it is saving', async () => {
    const saving = later<SystemInfo['source']>();
    const { fixture, el, box } = await render({ url: OURS, own: null }, () => saving.promise);
    fill(el, '#st-source', OWN);
    submit(el);
    fixture.detectChanges();
    fill(el, '#st-source', `${OWN}/app`);
    saving.resolve({ url: OWN, own: OWN });
    await settle(fixture);
    expect(box.value).toBe(`${OWN}/app`);
  });

  it('goes back to the address of the version when emptied', async () => {
    const { fixture, el, box, api, changed } = await render(
      { url: OWN, own: OWN },
      { url: OURS, own: null },
    );
    expect(box.value).toBe(OWN);
    fill(el, '#st-source', '');
    submit(el);
    await settle(fixture);
    expect(api.setSource).toHaveBeenCalledWith(null);
    expect(changed).toHaveBeenCalledWith({ url: OURS, own: null });
  });

  it('keeps what is being typed when another card saves', async () => {
    const { fixture, el, box } = await render({ url: OURS, own: null }, { url: OWN, own: OWN });
    fill(el, '#st-source', OWN);
    await settle(fixture);
    fixture.componentRef.setInput('source', { url: OURS, own: null });
    await settle(fixture);
    expect(box.value).toBe(OWN);
  });

  it('shows what is wrong with the address under it', async () => {
    const error = new HttpErrorResponse({
      status: 422,
      error: { message: 'x', errors: { source_url: ['Write a whole address.'] } },
    });
    const { fixture, el, changed } = await render(
      { url: null, own: null },
      vi.fn().mockRejectedValue(error),
    );
    fill(el, '#st-source', 'example.org');
    submit(el);
    await settle(fixture);
    expect(textOf(el)).toContain('Write a whole address.');
    expect(changed).not.toHaveBeenCalled();
  });
});
