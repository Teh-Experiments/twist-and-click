<?php

namespace App\Http\Controllers;

use App\Http\Resources\RecapResource;
use App\Models\ClassSession;
use App\Models\RecapPoster;
use App\Models\SessionRecap;
use App\Support\Recaps\RecapAccess;
use App\Support\Recaps\RecapChanges;
use App\Support\Recaps\RecapFiles;
use App\Support\Recaps\RecapPresenter;
use App\Support\System\DataImage;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Symfony\Component\HttpFoundation\Response as BaseResponse;

/** The recaps of the reader's classes, videos and notes: the list, the video itself, and changes by teachers and managers. */
class RecapController extends Controller
{
    /**
     * Largest part of a video sent at once. Browsers ask for the rest as they
     * play, so a slow phone never keeps a PHP process busy for minutes.
     */
    public const PART = 2_000_000;

    public function __construct(
        private readonly RecapAccess $access,
        private readonly RecapFiles $files,
        private readonly RecapPresenter $presenter,
        private readonly RecapChanges $changes,
    ) {}

    /**
     * @response array{
     *   data: list<RecapResource&array{missed: bool}>,
     *   seen_at: string|null,
     *   days: int|null,
     *   space: array{used: int, limit: int}|null
     * }
     */
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();

        return response()->json([
            'data' => $this->presenter->list($user),
            // When the student last opened Recaps: newer ones get a dot.
            'seen_at' => $user->recaps_seen_at?->toIso8601String(),
            'days' => RecapAccess::enabled() ? RecapAccess::days() : null,
            // For the managers' settings: bytes taken and allowed.
            'space' => $user->isManager() ? ['used' => $this->files->used(), 'limit' => RecapFiles::limit()] : null,
        ]);
    }

    /** The student opened Recaps: the dot on the menu goes away. */
    public function seen(Request $request): JsonResponse
    {
        $request->user()->forceFill(['recaps_seen_at' => CarbonImmutable::now()])->save();

        return response()->json(['seen_at' => $request->user()->recaps_seen_at->toIso8601String()]);
    }

    /** The video, in the parts the browser asks for (Range requests, which iPhones require). */
    public function video(Request $request, SessionRecap $recap): BaseResponse
    {
        abort_unless($this->access->canWatch($request->user(), $recap) && $this->files->exists((string) $recap->file), 404);
        $file = (string) $recap->file;
        $size = (int) filesize($this->files->path($file));
        // Always as MP4: a MOV with H.264 is one in all but name, and some browsers refuse the name.
        $headers = ['Content-Type' => 'video/mp4', 'Accept-Ranges' => 'bytes', 'Cache-Control' => 'private, max-age=3600'];

        if (! preg_match('/^bytes=(\d*)-(\d*)$/', (string) $request->header('Range'), $m) || $m[1].$m[2] === '') {
            // A file answer is "public" unless told otherwise, whatever its headers say.
            return response()->file($this->files->path($file), $headers)->setPrivate();
        }
        // "bytes=-500" asks for the last 500.
        $from = $m[1] === '' ? max(0, $size - (int) $m[2]) : (int) $m[1];
        $to = $m[1] === '' || $m[2] === '' ? $size - 1 : min($size - 1, (int) $m[2]);
        if ($from > $to) {
            return response('', 416, ['Content-Range' => "bytes */{$size}"]);
        }
        $to = min($to, $from + self::PART - 1);

        // Not Laravel's own Response, which takes a part made only of zero bytes for an empty one.
        return new BaseResponse($this->files->read($file, $from, $to), 206, $headers + [
            'Content-Range' => "bytes {$from}-{$to}/{$size}", 'Content-Length' => (string) ($to - $from + 1),
        ]);
    }

    /** The still; its address carries a fingerprint, so browsers keep it. */
    public function poster(Request $request, SessionRecap $recap): Response
    {
        abort_unless($this->access->canWatch($request->user(), $recap), 404);
        $image = DataImage::decode((string) RecapPoster::query()->where('session_recap_id', $recap->id)->value('image'));
        abort_if($image === null, 404);

        return response($image['bytes'], 200, ['Content-Type' => $image['type'], 'Cache-Control' => 'private, max-age=31536000, immutable']);
    }

    /**
     * Writes the notes of a class date, with a video or without, or deletes
     * them (null). "was" is what they said when the person opened them.
     */
    public function note(Request $request, ClassSession $session): JsonResponse
    {
        $this->ensureManages($request, $session);
        $data = $request->validate([
            'note' => ['present', 'nullable', 'string', 'max:'.RecapChanges::maxNote($session)],
            'was' => ['present', 'nullable', 'string'],
        ]);
        $recap = $this->changes->write($request->user(), $session, $data['note'], $data['was']);

        return response()->json(['data' => $recap ? new RecapResource($recap->load(RecapPresenter::WITH)) : null]);
    }

    /** Deletes the video. The notes stay, until they are deleted themselves. */
    public function destroy(Request $request, SessionRecap $recap): Response
    {
        $this->ensureManages($request, $recap->session);
        $this->changes->removeVideo($recap);

        return response()->noContent();
    }

    /** 404 rather than 403, so a teacher cannot tell which other recaps exist. */
    private function ensureManages(Request $request, ClassSession $session): void
    {
        abort_unless($this->access->manages($request->user(), $session), 404);
    }
}
