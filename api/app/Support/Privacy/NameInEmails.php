<?php

namespace App\Support\Privacy;

use App\Enums\NoticeGroup;
use App\Models\Notice;
use App\Models\OutboxMessage;
use App\Models\PushMessage;
use App\Support\Mail\SchoolMail;
use Illuminate\Support\Str;

/**
 * Someone's data was deleted: their name goes from what others were told about
 * them ("Ana can't come"), which the list of emails and their Notices still show.
 */
class NameInEmails
{
    /** Emails whose subject says somebody else's name, by their noticeKind(). */
    public const NAMING = ['partner', 'teacher_away'];

    /** The same, of notices. Every kind that goes by one of these is in the list above. */
    public const ABOUT_SOMEONE = [NoticeGroup::Partner, NoticeGroup::Teachers];

    /** What has not left yet goes whole, since it would still say the name. */
    public function forget(string $name, string $instead): void
    {
        $name = SchoolMail::line($name);
        // The whole name only: "Ana" is not in "Mariana", nor in "Ana Gil".
        $said = '/(?<![\p{L}\p{N}])'.preg_quote($name, '/').'(?![\p{L}\p{N}]| \p{Lu})/u';
        foreach (OutboxMessage::query()->whereIn('kind', self::NAMING)->lazyById() as $row) {
            if (! preg_match($said, $row->subject)) {
                continue;
            }
            $row->payload === '' ? $row->update(['subject' => Str::limit(preg_replace($said, $instead, $row->subject) ?? '', 250)]) : $row->delete();
        }
        foreach (Notice::query()->whereIn('group', self::ABOUT_SOMEONE)->lazyById() as $notice) {
            if (! preg_match($said, $notice->title.' '.$notice->body)) {
                continue;
            }
            if ($notice->push_message_id !== null) {
                PushMessage::query()->whereKey($notice->push_message_id)->delete();
            }
            $notice->available_at->isFuture() ? $notice->delete() : $notice->update([
                'title' => Str::limit(preg_replace($said, $instead, $notice->title) ?? '', 250),
                'body' => preg_replace($said, $instead, $notice->body) ?? '',
                // In their own words, such as why a teacher can't come.
                'note' => null,
            ]);
        }
    }
}
