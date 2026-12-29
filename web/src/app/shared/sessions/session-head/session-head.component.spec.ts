import { Location } from '@angular/common';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { SessionDetail } from '../../../core/school.model';
import { counts, inHours, sessionDetail } from '../../../../testing/fixtures';
import { clickButton, renderHost, textOf } from '../../../../testing/providers';
import { SessionHeadComponent } from './session-head.component';

@Component({
  imports: [SessionHeadComponent],
  template: `
    <app-session-head [session]="session" [failed]="failed" home="/teacher">
      <button type="button" actions>Edit</button><b chips>Blocked</b><i>More</i>
    </app-session-head>
  `,
})
class HostComponent {
  protected readonly session = shown;
  protected readonly failed = failed;
}

let shown: SessionDetail | null;
let failed: boolean;

describe('SessionHeadComponent', () => {
  function render(session: SessionDetail | null = sessionDetail(), broken = false) {
    shown = session;
    failed = broken;
    return renderHost(HostComponent);
  }

  it('says when and where the class is, with what the page adds in its place', () => {
    const { el } = render();
    const text = textOf(el);
    expect(text).toContain('Lindy Hop · Beginners');
    expect(text).toContain('Big room');
    expect(el.querySelector('header p > b')!.textContent).toBe('Blocked');
    expect(el.querySelector('header > i')!.textContent).toBe('More');
    expect(el.querySelector('header h1')!.closest('.justify-between')!.textContent).toContain(
      'Edit',
    );
  });

  it('says that a class is over, not that a role is missing', () => {
    const short = counts({ missing: { role: 'leader', count: 2 } });
    expect(textOf(render(sessionDetail({ counts: short })).el)).toContain('missingLeader');
    TestBed.resetTestingModule();
    const { el } = render(
      sessionDetail({ counts: short, starts_at: inHours(-2), ends_at: inHours(-1) }),
    );
    expect(textOf(el)).toContain('dashboard.finished');
    expect(textOf(el)).not.toContain('missingLeader');
  });

  it('steps to the dates before and after, in its own section', () => {
    const { el } = render(sessionDetail({ previous_id: 99, next_id: null }));
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    clickButton(el, 'session.previousDate');
    expect(navigate).toHaveBeenCalledWith(['/teacher/sessions', 99], { replaceUrl: true });
    const next = [...el.querySelectorAll('button')].find((b) =>
      b.textContent!.includes('session.nextDate'),
    )!;
    expect(next.disabled).toBe(true);
  });

  it('goes back to the previous screen, or to its section when opened directly', () => {
    const direct = render();
    const home = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    clickButton(direct.el, 'common.back');
    expect(home).toHaveBeenCalledWith('/teacher');
    TestBed.resetTestingModule();
    history.replaceState({ navigationId: 3 }, '');
    const { el } = render();
    const back = vi.spyOn(TestBed.inject(Location), 'back').mockImplementation(() => {});
    clickButton(el, 'common.back');
    expect(back).toHaveBeenCalled();
    history.replaceState(null, '');
  });

  it('waits while the date is on its way, and not once it failed', () => {
    expect(render(null).el.querySelector('[aria-busy]')).toBeTruthy();
    TestBed.resetTestingModule();
    expect(render(null, true).el.querySelector('[aria-busy]')).toBeNull();
  });
});
