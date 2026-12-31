import { Component, computed, inject, input, output } from '@angular/core';
import { LanguageService } from '../../../../../core/language.service';
import { NotifyService } from '../../../../../core/notify.service';
import { Skin } from '../../../../../core/school.model';
import { SessionService } from '../../../../../core/session.service';
import { DEFAULT_SKIN } from '../../../../../core/skins.config';
import { confirmRemoval } from '../../../../../shared/confirm-dialog/confirm-dialog.component';
import { DialogService } from '../../../../../shared/dialog.service';
import { UI } from '../../../../../shared/ui.imports';
import { SkinsService } from './skins.service';
import { actionRunner } from '../../../../../shared/action-runner.utils';
import { pickedFile } from '../../../../../shared/picked-file.utils';

/**
 * The installed skins as cards with a small picture, one of them chosen;
 * managers add more from a ZIP here and take off those they added.
 */
@Component({
  selector: 'app-skin-picker',
  imports: [UI],
  templateUrl: './skin-picker.component.html',
  styleUrl: './skin-picker.component.scss',
})
export class SkinPickerComponent {
  protected readonly skins = inject(SkinsService);
  protected readonly session = inject(SessionService);
  private readonly notify = inject(NotifyService);
  private readonly dialogs = inject(DialogService);
  private readonly language = inject(LanguageService);

  /** The id of the chosen skin. */
  readonly skin = input.required<string>();
  readonly picked = output<string>();
  /** A skin was added, replaced or removed on the server: its id. */
  readonly changed = output<string>();

  protected readonly defaultId = DEFAULT_SKIN.id;
  private readonly action = actionRunner();
  protected readonly busy = this.action.busy;
  /** How to make a skin: the guide ships with the release, in every language. */
  protected readonly guide = computed(() => `guides/${this.language.current()}/skins.html`);

  protected async add(event: Event): Promise<void> {
    const file = pickedFile(event);
    if (!file) return;
    await this.action.run(async () => {
      const skin = await this.skins.import(file);
      this.changed.emit(skin.id);
      this.picked.emit(skin.id);
      this.notify.success('settings.appearance.skinAdded', { name: skin.name });
    });
  }

  protected async remove(skin: Skin): Promise<void> {
    const yes = await confirmRemoval(this.dialogs, {
      title: 'settings.appearance.removeSkin',
      message: 'settings.appearance.removeSkinHelp',
    });
    if (!yes) return;
    await this.action.run(async () => {
      await this.skins.remove(skin);
      this.changed.emit(skin.id);
    });
  }
}
