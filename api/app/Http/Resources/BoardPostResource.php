<?php

namespace App\Http\Resources;

use App\Enums\BoardCompany;
use App\Enums\BoardGoal;
use App\Enums\BoardInterestStatus;
use App\Enums\BoardKind;
use App\Enums\BoardTime;
use App\Enums\DanceRole;
use App\Models\BoardInterest;
use App\Models\BoardPost;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;
use Illuminate\Support\Str;

/**
 * A post of the bulletin board, as others see it (only a first name, and
 * whether they are interested) or as whoever posted does (who is).
 *
 * @mixin BoardPost
 */
class BoardPostResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        $post = $this->resource;
        $mine = $post->user_id === $request->user()->id;
        $discipline = $post->danceClass->discipline ?? $post->discipline;
        $level = $post->danceClass->level ?? $post->level;

        return [
            'id' => $post->id,
            /** @var BoardKind */
            'kind' => $post->kind,
            // Never the whole name before they agree to be in touch.
            'name' => self::firstName($post),
            'discipline' => ['id' => $discipline->id, 'name' => $discipline->name, 'colour' => $discipline->colour],
            /** @var array{id: int, name: string}|null */
            'level' => $level ? ['id' => $level->id, 'name' => $level->name] : null,
            // Who they look for to practise.
            /** @var BoardCompany|null */
            'company' => $post->company,
            // What they dance, when it matters for that.
            /** @var DanceRole|null */
            'role' => $post->role,
            // Of those to enrol together.
            /** @var ClassSummary|null */
            'class' => $post->danceClass ? ClassSummary::of($post->danceClass) : null,
            /** @var array{id: int, name: string}|null */
            'term' => $post->term ? ['id' => $post->term->id, 'name' => $post->term->name] : null,
            // Of those to practise; without days or times, any.
            /** @var list<int> */
            'weekdays' => $post->days(),
            /** @var list<BoardTime> */
            'times' => $post->partsOfDay(),
            /** @var list<BoardGoal> */
            'goals' => $post->aims(),
            'until' => $post->until->toDateString(),
            // This student's own interest in someone else's.
            /** @var BoardInterestStatus|null */
            'interest' => $mine ? null : $post->interests->first()?->status,
            // Who is interested in their own, those they said no to left out.
            /** @var list<array{id: int, name: string, status: 'pending'|'accepted'}> */
            'interested' => $mine ? $post->interests->reject(fn (BoardInterest $i) => $i->status === BoardInterestStatus::Declined)
                ->map(fn (BoardInterest $i) => ['id' => $i->id, 'name' => $i->user->name, 'status' => $i->status->value])->values()->all() : [],
        ];
    }

    private static function firstName(BoardPost $post): string
    {
        return Str::before(trim($post->user->name), ' ');
    }
}
