<?php

namespace App\Support\Recaps;

use App\Http\Resources\RecapResource;
use App\Models\Absence;
use App\Models\ClassSession;
use App\Models\SessionRecap;
use App\Models\SpotClaim;
use App\Models\User;
use App\Support\Attendance\Pauses;
use Illuminate\Support\Collection;

/** Recaps as the app shows them: in lists, on their own page and on the class date. */
class RecapPresenter
{
    /** What a RecapResource reads; the still itself never travels with a list. */
    public const WITH = [
        'poster:id,session_recap_id,fingerprint', 'author:id,name',
        'session.danceClass.discipline', 'session.danceClass.level', 'session.danceClass.room',
    ];

    public function __construct(
        private readonly RecapAccess $access,
        private readonly RecapFiles $files,
        private readonly Pauses $pauses,
    ) {}

    /**
     * The recaps this person may watch, newest class first. Students do not
     * see one whose file is gone (a restored database copy); managers do.
     *
     * @return list<array<string, mixed>>
     */
    public function list(User $user): array
    {
        $recaps = $this->access->visibleTo($user)->with(self::WITH)->get()
            ->filter(fn (SessionRecap $r) => ! $user->isStudent() || $this->files->exists($r->file))
            ->sortByDesc(fn (SessionRecap $r) => [$r->session->starts_at->getTimestamp(), $r->id]);
        $missed = $this->missed($user, $recaps);

        return $recaps->map(fn (SessionRecap $r) => (new RecapResource($r))->resolve() + ['missed' => $missed->contains($r->class_session_id)])->values()->all();
    }

    /**
     * For the page of one class date: its recap, and whether one can be added.
     *
     * @return array{recap: RecapResource|null, can_add_recap: bool}
     */
    public function forSession(ClassSession $session): array
    {
        $recap = RecapAccess::enabled() && $this->access->kept($session)
            ? SessionRecap::query()->with(self::WITH)->where('class_session_id', $session->id)->where('state', SessionRecap::READY)->latest('id')->first()
            : null;

        return ['recap' => $recap ? new RecapResource($recap) : null, 'can_add_recap' => $this->access->open($session)];
    }

    /**
     * For a calendar: which of these dates have a recap.
     *
     * @param  Collection<int, ClassSession>  $sessions
     * @return Collection<int, int> keyed by session id
     */
    public function among(Collection $sessions): Collection
    {
        return RecapAccess::enabled()
            ? SessionRecap::query()->whereIn('class_session_id', $sessions->pluck('id'))->where('state', SessionRecap::READY)->pluck('id', 'class_session_id')
            : collect();
    }

    public function canAdd(ClassSession $session): bool
    {
        return $this->access->open($session);
    }

    /**
     * The dates among these that the student missed, also while on a pause.
     *
     * @param  Collection<int, SessionRecap>  $recaps
     * @return Collection<int, int> session ids
     */
    private function missed(User $user, Collection $recaps): Collection
    {
        if (! $user->isStudent()) {
            return collect();
        }
        $pauses = $this->pauses->of([$user->id]);
        $came = SpotClaim::query()->active()->where('user_id', $user->id)->pluck('class_session_id');
        $paused = $recaps->pluck('session')->filter(fn (ClassSession $s) => Pauses::covers($pauses, $user->id, $s->date->toDateString()));

        return Absence::query()->where('user_id', $user->id)->whereIn('class_session_id', $recaps->pluck('class_session_id'))->pluck('class_session_id')
            ->concat($paused->pluck('id')->diff($came))->unique()->values();
    }
}
