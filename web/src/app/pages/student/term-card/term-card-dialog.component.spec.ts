import { TestBed } from '@angular/core/testing';
import { NotifyService } from '../../../core/notify.service';
import { StudentApiService } from '../../../core/student-api.service';
import { wrapUp } from '../../../../testing/fixtures';
import {
  clickButton,
  mockNotify,
  mockService,
  provideDialog,
  provideTestApp,
  settle,
  textOf,
  StandIns,
} from '../../../../testing/providers';
import { TermCardDialogComponent } from './term-card-dialog.component';

describe('TermCardDialogComponent', () => {
  const blob = new Blob(['png'], { type: 'image/png' });
  let toBlob: ReturnType<typeof vi.fn>;
  let context: unknown;
  const fakeContext = () => ({
    fillRect: vi.fn(),
    fillText: vi.fn(),
    measureText: () => ({ width: 10 }),
    beginPath: vi.fn(),
    arc: vi.fn(),
    stroke: vi.fn(),
  });

  beforeEach(() => {
    context = fakeContext();
    toBlob = vi.fn((done: (b: Blob | null) => void) => done(blob));
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => context as never);
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(
      toBlob as unknown as HTMLCanvasElement['toBlob'],
    );
    URL.createObjectURL = vi.fn(() => 'blob:card');
    URL.revokeObjectURL = vi.fn();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    Reflect.deleteProperty(navigator, 'canShare');
    Reflect.deleteProperty(navigator, 'share');
  });

  async function render(
    summary: StandIns<StudentApiService>['termSummary'] = vi.fn().mockResolvedValue(wrapUp()),
  ) {
    const api = mockService(StudentApiService, { termSummary: summary });
    const notify = mockNotify();
    const dialog = provideDialog({ termId: 4 });
    TestBed.configureTestingModule({
      imports: [TermCardDialogComponent],
      providers: [provideTestApp(), api.provider, notify.provider, ...dialog.providers],
    });
    const fixture = TestBed.createComponent(TermCardDialogComponent);
    fixture.detectChanges();
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    return { fixture, el, api: api.mock, notify: notify.mock, ref: dialog.ref };
  }

  it('draws the term and saves the picture', async () => {
    const { fixture, el, api, ref } = await render();
    expect(api.termSummary).toHaveBeenCalledWith(4);
    expect(el.querySelector('img')!.getAttribute('src')).toBe('blob:card');
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    clickButton(el, 'wrapUp.save');
    expect(click).toHaveBeenCalled();
    clickButton(el, 'common.close');
    expect(ref.close).toHaveBeenCalled();
    fixture.destroy();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:card');
  });

  it('shares it where the device can', async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'canShare', { value: () => true, configurable: true });
    Object.defineProperty(navigator, 'share', { value: share, configurable: true });
    const { fixture, el } = await render();
    clickButton(el, 'wrapUp.share');
    await settle(fixture);
    expect(share.mock.calls[0][0].files[0].name).toBe('January.png');

    // Closing the share sheet is fine; any other failure saves the picture instead.
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    share.mockRejectedValueOnce(Object.assign(new Error('x'), { name: 'AbortError' }));
    clickButton(el, 'wrapUp.share');
    await settle(fixture);
    expect(click).not.toHaveBeenCalled();
    share.mockRejectedValueOnce(new Error('denied'));
    clickButton(el, 'wrapUp.share');
    await settle(fixture);
    expect(click).toHaveBeenCalled();
  });

  it('says so when the picture cannot be made', async () => {
    const failed = await render(vi.fn().mockRejectedValue(new Error('down')));
    expect(textOf(failed.el)).toContain('wrapUp.failed');
    expect(TestBed.inject(NotifyService).error).toHaveBeenCalled();

    TestBed.resetTestingModule();
    context = null;
    const noCanvas = await render();
    expect(textOf(noCanvas.el)).toContain('wrapUp.failed');

    TestBed.resetTestingModule();
    context = fakeContext();
    toBlob.mockImplementation((done: (b: Blob | null) => void) => done(null));
    const noBlob = await render();
    expect(textOf(noBlob.el)).toContain('wrapUp.failed');
  });
});
