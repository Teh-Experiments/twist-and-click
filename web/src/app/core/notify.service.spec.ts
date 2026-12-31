import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { TranslateService, provideTranslateService } from '@ngx-translate/core';
import { toast } from '@spartan-ng/brain/sonner';
import { NotifyService, errorMessage } from './notify.service';
import { SessionService } from './session.service';

describe('NotifyService', () => {
  let service: NotifyService;
  let translate: TranslateService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideTranslateService({ fallbackLang: 'es' })],
    });
    service = TestBed.inject(NotifyService);
    translate = TestBed.inject(TranslateService);
    translate.setTranslation('es', { done: 'Hecho', 'errors.unknown': 'Algo falló' });
    translate.use('es');
  });

  it('shows a translated success message', () => {
    const spy = vi.spyOn(toast, 'success');
    service.success('done');
    expect(spy).toHaveBeenCalledWith('Hecho', { duration: 4000 });
  });

  it('offers to undo, which takes the message away', () => {
    const shown = vi.spyOn(toast, 'success').mockReturnValue(5);
    const dismissed = vi.spyOn(toast, 'dismiss').mockReturnValue(5);
    const undo = vi.fn();
    service.undoable('done', {}, undo);
    const action = shown.mock.lastCall![1]!.action!;
    expect(action.label).toBe('common.undo');
    action.onClick(new MouseEvent('click'));
    expect(dismissed).toHaveBeenCalledWith(5);
    expect(undo).toHaveBeenCalledOnce();
  });

  it('shows something worth knowing', () => {
    const spy = vi.spyOn(toast, 'info');
    service.info('done');
    expect(spy).toHaveBeenCalledWith('Hecho', { duration: 6000 });
  });

  it('says that an email is on its way, except in the public demo, which sends none', () => {
    translate.setTranslation('es', { 'demo.notSent': 'No se envía' }, true);
    const success = vi.spyOn(toast, 'success');
    const info = vi.spyOn(toast, 'info');
    service.sent('done');
    expect(success).toHaveBeenLastCalledWith('Hecho', { duration: 4000 });
    TestBed.inject(SessionService).demo.set(true);
    service.sent('done');
    expect(success).toHaveBeenCalledTimes(1);
    expect(info).toHaveBeenLastCalledWith('No se envía', { duration: 6000 });
  });

  it('shows an error, or a translated message when given a key', () => {
    const spy = vi.spyOn(toast, 'error');
    service.error(new Error('x'));
    expect(spy).toHaveBeenLastCalledWith('Algo falló', { duration: 6000 });
    service.failed('done');
    expect(spy).toHaveBeenLastCalledWith('Hecho', { duration: 6000 });
  });
});

describe('errorMessage', () => {
  let translate: TranslateService;
  const http = (status: number, error: unknown = null) => new HttpErrorResponse({ status, error });

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideTranslateService({ fallbackLang: 'es' })],
    });
    translate = TestBed.inject(TranslateService);
  });

  it('shows the first validation error', () => {
    const err = http(422, { message: 'Invalid', errors: { email: ['Email taken'] } });
    expect(errorMessage(err, translate)).toBe('Email taken');
  });

  it('uses the message of a validation error without field errors', () => {
    expect(errorMessage(http(422, { message: 'Invalid', errors: {} }), translate)).toBe('Invalid');
  });

  it('names network, expired and forbidden errors', () => {
    expect(errorMessage(http(0), translate)).toBe('errors.network');
    expect(errorMessage(http(419), translate)).toBe('errors.expired');
    expect(errorMessage(http(403), translate)).toBe('errors.forbidden');
    expect(
      errorMessage(http(403, { message: 'Not in the demo', demo_locked: true }), translate),
    ).toBe('Not in the demo');
    const off = { message: 'The school has no board', switched_off: true };
    expect(errorMessage(http(403, off), translate)).toBe('The school has no board');
  });

  it("uses the server's message, else a general one", () => {
    expect(errorMessage(http(500, { message: 'Boom' }), translate)).toBe('Boom');
    expect(errorMessage(http(500), translate)).toBe('errors.unknown');
    expect(errorMessage('oops', translate)).toBe('errors.unknown');
  });
});
