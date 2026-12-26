import { TestBed } from '@angular/core/testing';
import { injectBrnButtonConfig, provideBrnButtonConfig } from './hlm-button.token';

describe('button config', () => {
  it('defaults to the default variant and size', () => {
    expect(TestBed.runInInjectionContext(injectBrnButtonConfig)).toEqual({
      variant: 'default',
      size: 'default',
    });
  });

  it('takes what a provider sets, keeping the rest', () => {
    TestBed.configureTestingModule({ providers: [provideBrnButtonConfig({ variant: 'ghost' })] });
    expect(TestBed.runInInjectionContext(injectBrnButtonConfig)).toEqual({
      variant: 'ghost',
      size: 'default',
    });
  });
});
