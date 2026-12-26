import { OVERLAY_DEFAULT_CONFIG } from '@angular/cdk/overlay';
import { TestBed } from '@angular/core/testing';
import { provideSpartanHlm } from './provide-spartan-hlm.utils';

describe('provideSpartanHlm', () => {
  it('keeps CDK overlays out of the browser popover layer', () => {
    TestBed.configureTestingModule({ providers: [provideSpartanHlm()] });
    expect(TestBed.inject(OVERLAY_DEFAULT_CONFIG)).toEqual({ usePopover: false });
  });
});
