import { TestBed } from '@angular/core/testing';
import { injectHlmCardConfig, provideHlmCardConfig } from './hlm-card.token';

describe('card config', () => {
  it('defaults to the default size', () => {
    expect(TestBed.runInInjectionContext(injectHlmCardConfig)).toEqual({ size: 'default' });
  });

  it('takes the size a provider sets', () => {
    TestBed.configureTestingModule({ providers: [provideHlmCardConfig({ size: 'sm' })] });
    expect(TestBed.runInInjectionContext(injectHlmCardConfig)).toEqual({ size: 'sm' });
  });
});
