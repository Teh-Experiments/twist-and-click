import { TestBed } from '@angular/core/testing';
import {
  injectHlmItemConfig,
  injectHlmItemMediaConfig,
  provideHlmItemConfig,
  provideHlmItemMediaConfig,
} from './hlm-item.token';

describe('item config', () => {
  it('defaults to the default look for items and their media', () => {
    expect(TestBed.runInInjectionContext(injectHlmItemConfig)).toEqual({
      variant: 'default',
      size: 'default',
    });
    expect(TestBed.runInInjectionContext(injectHlmItemMediaConfig)).toEqual({
      variant: 'default',
    });
  });

  it('takes what the providers set, keeping the rest', () => {
    TestBed.configureTestingModule({
      providers: [
        provideHlmItemConfig({ size: 'sm' }),
        provideHlmItemMediaConfig({ variant: 'icon' }),
      ],
    });
    expect(TestBed.runInInjectionContext(injectHlmItemConfig)).toEqual({
      variant: 'default',
      size: 'sm',
    });
    expect(TestBed.runInInjectionContext(injectHlmItemMediaConfig)).toEqual({ variant: 'icon' });
  });
});
