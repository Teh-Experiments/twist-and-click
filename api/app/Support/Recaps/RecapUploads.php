<?php

namespace App\Support\Recaps;

use App\Models\ClassSession;
use App\Models\RecapPoster;
use App\Models\SessionRecap;
use App\Models\User;
use App\Support\System\DataImage;
use App\Support\System\SwitchedOff;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use RuntimeException;

/**
 * A recap arrives in pieces, small enough for any hosting's upload limit:
 * start() reserves the space, append() adds each piece after the last one,
 * and finish() checks the file and shows it to the students. The recap it
 * replaces, if any, stays until then, and its notes go on with the new video.
 */
class RecapUploads
{
    /** Largest video, in bytes, and longest, in seconds. */
    public const MAX_BYTES = 200_000_000;

    public const MAX_SECONDS = 300;

    /** Largest piece accepted; the app sends 2 MB, less where the hosting refuses that. */
    public const MAX_PIECE = 8_000_000;

    /** Unfinished uploads one person can have: each keeps its whole size reserved. */
    private const MAX_OPEN = 3;

    public function __construct(private readonly RecapFiles $files, private readonly RecapAccess $access) {}

    public function start(User $by, ClassSession $session, int $size, ?string $note): SessionRecap
    {
        SwitchedOff::unless(RecapAccess::enabled(), __('recaps.off'));
        if (! $this->access->open($session)) {
            $this->fail('size', __('recaps.not_open'));
        }

        // One at a time in the school, so several at once cannot reserve the same free space.
        return Cache::lock('recap-start', 30)->block(10, fn () => $this->reserve($by, $session, $size, $note));
    }

    private function reserve(User $by, ClassSession $session, int $size, ?string $note): SessionRecap
    {
        // Another try by the same person starts from nothing, and their oldest left half way go.
        $open = SessionRecap::query()->where('user_id', $by->id)->where('state', SessionRecap::UPLOADING)->orderByDesc('id')->get();
        [$again, $others] = $open->partition('class_session_id', $session->id);
        $again->concat($others->slice(self::MAX_OPEN - 1))->each->delete();
        // The recap this one replaces gives its space back.
        $freed = (int) SessionRecap::query()->where('class_session_id', $session->id)
            ->where('state', SessionRecap::READY)->where('file', '!=', RecapFiles::DEMO)->sum('size');
        if ($this->files->used() - $freed + $size > RecapFiles::limit()) {
            $this->fail('size', __('recaps.no_space'));
        }
        if (! $this->files->ready()) {
            throw new RuntimeException("Cannot write in {$this->files->dir()}.");
        }

        return SessionRecap::query()->create([
            'class_session_id' => $session->id,
            'user_id' => $by->id,
            'file' => $this->files->newName(),
            'size' => $size,
            'note' => $note,
        ]);
    }

    /**
     * Adds a piece that starts at byte $at. Returns the bytes received so far;
     * when $at is not where the file ends (the answer to an earlier try got
     * lost), nothing is written and the app goes on from the returned number.
     */
    public function append(SessionRecap $recap, int $at, string $bytes): int
    {
        return Cache::lock('recap-upload-'.$recap->id, 60)->block(20, function () use ($recap, $at, $bytes) {
            $recap->refresh();
            if ($at !== $recap->received || $bytes === '') {
                return $recap->received;
            }
            if ($at + strlen($bytes) > $recap->size) {
                $this->fail('at', __('recaps.not_a_video'));
            }
            $this->files->append($recap->file, $at, $bytes);
            $recap->update(['received' => $at + strlen($bytes)]);

            return $recap->received;
        });
    }

    public function finish(SessionRecap $recap, ?string $poster): SessionRecap
    {
        $duration = $recap->received === $recap->size ? RecapVideo::duration($this->files->path($recap->file)) : false;
        if ($duration === false) {
            $recap->delete();
            $this->fail('file', __('recaps.not_a_video'));
        }
        // A few seconds of grace: phones round the length differently.
        if ($duration > self::MAX_SECONDS + 5) {
            $recap->delete();
            $this->fail('file', __('recaps.too_long', ['minutes' => self::MAX_SECONDS / 60]));
        }

        // One at a time for a class date: of two recaps finished at once, the later
        // one replaces the earlier one, and they do not delete each other.
        DB::transaction(function () use ($recap, $poster, $duration) {
            ClassSession::query()->whereKey($recap->class_session_id)->lockForUpdate()->first();
            $before = SessionRecap::query()->where('class_session_id', $recap->class_session_id)->where('state', SessionRecap::READY)
                ->whereKeyNot($recap->id)->get();
            // Asked twice at once (the answer was slow and the app tried again): the second finds it done.
            if (! $recap->refresh()->isReady()) {
                // Notes somebody wrote on the date while this was on its way are not lost.
                $note = $before->pluck('note')->push($recap->note)->filter()->unique()->implode("\n\n");
                $recap->update(['note' => $note === '' ? null : $note, 'state' => SessionRecap::READY, 'duration_seconds' => $duration, 'published_at' => CarbonImmutable::now()]);
                if ($poster !== null) {
                    RecapPoster::query()->create(['session_recap_id' => $recap->id, 'image' => $poster, 'fingerprint' => DataImage::fingerprint($poster)]);
                }
            }

            // While the date is held, so nobody writes notes on one that goes. Their files, only once the new one is saved for good.
            SessionRecap::query()->whereKey($before->modelKeys())->delete();
            DB::afterCommit(fn () => $before->pluck('file')->filter()->each(fn (string $file) => $this->files->delete($file)));
        }, attempts: 3);

        return $recap;
    }

    private function fail(string $field, string $message): never
    {
        throw ValidationException::withMessages([$field => $message]);
    }
}
