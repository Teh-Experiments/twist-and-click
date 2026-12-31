import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  HlmField,
  HlmFieldContent,
  HlmFieldDescription,
  HlmFieldError,
  HlmFieldGroup,
  HlmFieldLabel,
  HlmFieldLegend,
  HlmFieldSeparator,
  HlmFieldSet,
  HlmFieldTitle,
} from './index';

@Component({
  imports: [
    HlmFieldContent,
    HlmFieldDescription,
    HlmFieldError,
    HlmFieldGroup,
    HlmFieldLabel,
    HlmFieldLegend,
    HlmFieldSeparator,
    HlmFieldSet,
    HlmFieldTitle,
    HlmField,
  ],
  template: `
    <div hlmFieldContent class="mine"></div>
    <div hlmFieldDescription class="mine"></div>
    <hlm-field-error class="mine"></hlm-field-error>
    <div hlmFieldGroup class="mine"></div>
    <div hlmFieldLabel class="mine"></div>
    <legend hlmFieldLegend class="mine"></legend>
    <hlm-field-separator class="mine"></hlm-field-separator>
    <fieldset hlmFieldSet class="mine"></fieldset>
    <div hlmFieldTitle class="mine"></div>
    <div hlmField class="mine"></div>
  `,
})
class Parts {}

describe('HlmField', () => {
  it('gives each part its look, and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Parts);
    fixture.detectChanges();
    const parts: Element[] = [...fixture.nativeElement.querySelectorAll('.mine')];
    expect(parts.map((part) => part.getAttribute('data-slot'))).toEqual([
      'field-content',
      'field-description',
      'field-error',
      'field-group',
      'field-label',
      'field-legend',
      'field-separator',
      'field-set',
      'field-label',
      'field',
    ]);
    // None is left with just that.
    const plain = parts.filter((part) => part.classList.length === 1);
    expect(plain.map((part) => part.getAttribute('data-slot'))).toEqual([]);
  });
});
