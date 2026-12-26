import { TestBed } from '@angular/core/testing';
import {
  injectHlmDropdownMenuConfig,
  provideHlmDropdownMenuConfig,
} from './hlm-dropdown-menu.token';

describe('dropdown menu config', () => {
  it('opens below, from the start edge, by default', () => {
    expect(TestBed.runInInjectionContext(injectHlmDropdownMenuConfig)).toEqual({
      align: 'start',
      side: 'bottom',
    });
  });

  it('takes what a provider sets, keeping the rest', () => {
    TestBed.configureTestingModule({ providers: [provideHlmDropdownMenuConfig({ side: 'top' })] });
    expect(TestBed.runInInjectionContext(injectHlmDropdownMenuConfig)).toEqual({
      align: 'start',
      side: 'top',
    });
  });
});
