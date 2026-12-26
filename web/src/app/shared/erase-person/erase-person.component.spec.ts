import { TestBed } from '@angular/core/testing';
import {
  clickButton,
  formDialogs,
  mockNotify,
  mockService,
  provideTestApp,
  settle,
  textOf,
  UNUSED,
} from '../../../testing/providers';
import { ErasePersonComponent } from './erase-person.component';
import { ErasePersonService } from './erase-person.service';

describe('ErasePersonComponent', () => {
  function render(dialogs = formDialogs({ current_password: 'secret' })) {
    const api = mockService(ErasePersonService, { erase: UNUSED });
    const notify = mockNotify();
    TestBed.configureTestingModule({
      imports: [ErasePersonComponent],
      providers: [provideTestApp(), api.provider, notify.provider, dialogs.provider],
    });
    const fixture = TestBed.createComponent(ErasePersonComponent);
    fixture.componentRef.setInput('user', { id: 20, name: 'Eva' });
    const done = vi.fn();
    fixture.componentInstance.done.subscribe(done);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    return { fixture, el, api: api.mock, notify: notify.mock, done, open: dialogs.mock.open };
  }

  it("asks for the manager's password, then deletes the person's data", async () => {
    const { fixture, el, api, notify, done, open } = render();
    clickButton(el, 'erasePerson.button');
    await settle(fixture);
    expect(open.mock.calls[0][1]).toMatchObject({
      title: 'erasePerson.title',
      danger: true,
      submitLabel: 'erasePerson.confirm',
      fields: [{ key: 'current_password', type: 'password', hint: 'erasePerson.message' }],
    });
    expect(api.erase).toHaveBeenCalledWith(20, 'secret');
    expect(notify.success).toHaveBeenCalledWith('erasePerson.done');
    expect(done).toHaveBeenCalledTimes(1);
  });

  it('deletes nothing when the dialog is closed', async () => {
    const { fixture, el, api, done } = render(formDialogs(undefined));
    clickButton(el, 'erasePerson.button');
    await settle(fixture);
    expect(api.erase).not.toHaveBeenCalled();
    expect(done).not.toHaveBeenCalled();
  });

  it('says that a teacher comes off their classes', async () => {
    const { fixture, el, open } = render(formDialogs(undefined));
    fixture.componentRef.setInput('teaches', true);
    clickButton(el, 'erasePerson.button');
    await settle(fixture);
    expect(open.mock.calls[0][1]).toMatchObject({
      fields: [{ hint: 'erasePerson.teacherMessage' }],
    });
  });

  it('explains the button when asked to', () => {
    const { fixture, el } = render();
    expect(textOf(el)).not.toContain('erasePerson.help');
    fixture.componentRef.setInput('help', true);
    fixture.detectChanges();
    expect(textOf(el)).toContain('erasePerson.help');
  });
});
