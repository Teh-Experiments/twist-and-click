<?php

namespace App\Support\Recaps;

use App\Models\ClassSession;
use App\Models\SessionRecap;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Changes to the recap of a class date once it is there: its notes, which can
 * also be all there is, and taking the video away. Each holds the date first,
 * so a class's two teachers don't undo each other.
 */
class RecapChanges
{
    /** Letters the notes of a class can have. */
    public const MAX_NOTE = 2000;

    /** Those they can have now: two people's, joined when a video arrived (RecapUploads), can be longer and still be edited. */
    public static function maxNote(ClassSession $session): int
    {
        $longest = SessionRecap::query()->where('class_session_id', $session->id)->where('state', SessionRecap::READY)
            ->pluck('note')->max(fn (?string $note) => mb_strlen((string) $note));

        return max(self::MAX_NOTE, (int) $longest);
    }

    public function __construct(private readonly RecapAccess $access, private readonly RecapFiles $files) {}

    /**
     * Writes the notes of a date, or deletes them with null. $was is what the
     * person had in front of them: when someone else has written since,
     * nothing changes, so neither loses their text. Returns the recap, or
     * null when nothing is left of it.
     */
    public function write(User $by, ClassSession $session, ?string $note, ?string $was): ?SessionRecap
    {
        return DB::transaction(function () use ($by, $session, $note, $was) {
            $recap = $this->hold($session->id);
            $now = $recap?->note;
            if ($now === $note) {
                return $recap;
            }
            if ($now !== $was) {
                throw ValidationException::withMessages(['note' => __('recaps.notes_changed')]);
            }
            if ($recap === null) {
                if (! $this->access->openForNotes($session->refresh())) {
                    throw ValidationException::withMessages(['note' => __('recaps.notes_not_open')]);
                }

                return SessionRecap::query()->create([
                    'class_session_id' => $session->id,
                    'user_id' => $by->id,
                    'state' => SessionRecap::READY,
                    'size' => 0,
                    'note' => $note,
                    'published_at' => CarbonImmutable::now(),
                ]);
            }
            if ($note === null && $recap->file === null) {
                $recap->delete();

                return null;
            }
            $recap->update(['note' => $note]);

            return $recap;
        }, attempts: 3);
    }

    /** Takes the video away. The notes stay; when there are none, or it was still uploading, the whole recap goes. */
    public function removeVideo(SessionRecap $recap): void
    {
        DB::transaction(function () use ($recap) {
            $this->hold($recap->class_session_id);
            // Read again once held: someone may have just written its notes.
            $recap = SessionRecap::query()->whereNotNull('file')->find($recap->id);
            if ($recap?->note === null || ! $recap->isReady()) {
                $recap?->delete();

                return;
            }
            $file = $recap->file;
            $recap->poster()->delete();
            $recap->update(['file' => null, 'size' => 0, 'received' => 0, 'duration_seconds' => null]);
            DB::afterCommit(fn () => $this->files->delete($file));
        }, attempts: 3);
    }

    /** Holds the date until the change is saved, and reads its recap. */
    private function hold(int $session): ?SessionRecap
    {
        ClassSession::query()->whereKey($session)->lockForUpdate()->first();

        return SessionRecap::query()->where('class_session_id', $session)->where('state', SessionRecap::READY)->latest('id')->first();
    }
}
