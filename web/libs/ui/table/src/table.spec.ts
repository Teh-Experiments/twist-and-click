import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  HlmCaption,
  HlmTBody,
  HlmTFoot,
  HlmTHead,
  HlmTable,
  HlmTableContainer,
  HlmTd,
  HlmTh,
  HlmTr,
} from './index';

@Component({
  imports: [
    HlmCaption,
    HlmTBody,
    HlmTFoot,
    HlmTHead,
    HlmTableContainer,
    HlmTable,
    HlmTd,
    HlmTh,
    HlmTr,
  ],
  template: `
    <caption hlmCaption class="mine"></caption>
    <tbody hlmTBody class="mine"></tbody>
    <tfoot hlmTFoot class="mine"></tfoot>
    <thead hlmTHead class="mine"></thead>
    <div hlmTableContainer class="mine"></div>
    <table hlmTable class="mine"></table>
    <td hlmTd class="mine"></td>
    <th hlmTh class="mine"></th>
    <tr hlmTr class="mine"></tr>
  `,
})
class Parts {}

describe('HlmTable', () => {
  it('gives each part its look, and keeps the classes it is given', () => {
    const fixture = TestBed.createComponent(Parts);
    fixture.detectChanges();
    const parts: Element[] = [...fixture.nativeElement.querySelectorAll('.mine')];
    expect(parts.map((part) => part.getAttribute('data-slot'))).toEqual([
      'table-caption',
      'table-body',
      'table-footer',
      'table-header',
      'table-container',
      'table',
      'table-cell',
      'table-head',
      'table-row',
    ]);
    // None is left with just that.
    const plain = parts.filter((part) => part.classList.length === 1);
    expect(plain.map((part) => part.getAttribute('data-slot'))).toEqual([]);
  });
});
