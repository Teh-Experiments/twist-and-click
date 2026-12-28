<?php

namespace App\Http\Controllers;

use App\Http\Resources\RecapResource;
use App\Models\ClassSession;
use App\Models\SessionRecap;
use App\Support\Recaps\RecapAccess;
use App\Support\Recaps\RecapChanges;
use App\Support\Recaps\RecapPresenter;
use App\Support\Recaps\RecapUploads;
use App\Support\System\DataImage;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** Adding a recap video to a class date, in three steps: start, the pieces of the video, finish. */
class RecapUploadController extends Controller
{
    public function __construct(private readonly RecapUploads $uploads, private readonly RecapAccess $access) {}

    public function store(Request $request, ClassSession $session): JsonResponse
    {
        abort_unless($this->access->manages($request->user(), $session), 404);
        $data = $request->validate([
            // Bytes of the video about to be sent.
            'size' => ['required', 'integer', 'min:1', 'max:'.RecapUploads::MAX_BYTES],
            'note' => ['sometimes', 'nullable', 'string', 'max:'.RecapChanges::MAX_NOTE],
        ], ['size.max' => __('recaps.too_big', ['mb' => RecapUploads::MAX_BYTES / 1_000_000])]);
        $recap = $this->uploads->start($request->user(), $session, (int) $data['size'], $data['note'] ?? null);

        return response()->json(['id' => $recap->id, 'received' => 0], 201);
    }

    /**
     * One piece of the video as the raw body, starting at byte "at". Answers
     * how many bytes are in, which is where the next piece must start.
     */
    public function piece(Request $request, SessionRecap $recap): JsonResponse
    {
        abort_if($recap->isReady(), 404);
        $this->ensureTheirs($request, $recap);
        $data = $request->validate(['at' => ['required', 'integer', 'min:0']]);
        $bytes = $request->getContent();
        abort_if(strlen($bytes) > RecapUploads::MAX_PIECE, 413);

        return response()->json(['received' => $this->uploads->append($recap, (int) $data['at'], $bytes)]);
    }

    /** Every piece is in: check the video and show it to the students. */
    public function finish(Request $request, SessionRecap $recap): JsonResponse
    {
        // Published already, and the answer got lost: say it again.
        $ready = $recap->isReady();
        $this->ensureTheirs($request, $recap);
        $data = $request->validate(['poster' => ['sometimes', 'nullable', 'string', 'max:400000', DataImage::RULE]]);

        $recap = $ready ? $recap : $this->uploads->finish($recap, $data['poster'] ?? null);

        return response()->json(['data' => new RecapResource($recap->load(RecapPresenter::WITH))]);
    }

    /** Whoever started it, while they still give that class. */
    private function ensureTheirs(Request $request, SessionRecap $recap): void
    {
        abort_unless($recap->user_id === $request->user()->id && $this->access->manages($request->user(), $recap->session), 404);
    }
}
