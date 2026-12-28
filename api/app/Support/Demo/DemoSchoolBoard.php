<?php

namespace App\Support\Demo;

use App\Enums\BoardInterestStatus;
use App\Enums\BoardKind;
use App\Enums\DanceRole;
use App\Models\BoardPost;
use App\Models\Discipline;
use App\Models\Enrolment;
use App\Models\Term;
use App\Models\User;
use App\Support\Partners\BulletinBoard;
use Carbon\CarbonImmutable;
use Illuminate\Support\Collection;

/** The bulletin board of the example school: a few students looking for someone, and one interested in the post of the student who can log in. */
class DemoSchoolBoard
{
    /** When the others can practise, and what for. */
    private const PRACTICE = [
        ['company' => 'person', 'weekdays' => [1, 3], 'times' => ['evening'], 'goals' => ['technique', 'review']],
        ['company' => 'couples', 'weekdays' => [6, 7], 'times' => [], 'goals' => ['social']],
        ['company' => 'group', 'weekdays' => [], 'times' => [], 'goals' => ['choreography', 'competition']],
    ];

    public function create(Term $current, ?User $star): void
    {
        $next = Term::query()->where('starts_on', '>', $current->ends_on->toDateString())->orderBy('starts_on')->first() ?? $current;
        // One student of each class with partners, whoever joined it first after the one before.
        $people = Enrolment::query()->with(['user', 'danceClass.discipline'])->where('term_id', $current->id)->toTermEnd()->whereNotNull('role')
            ->when($star, fn ($q) => $q->where('user_id', '!=', $star->id))->orderBy('dance_class_id')->orderByDesc('id')->get()->toBase()
            ->unique('user_id')->unique('dance_class_id')->values();

        foreach ($people->take(3) as $enrolment) {
            $this->post($enrolment, ['kind' => BoardKind::ClassTogether, 'dance_class_id' => $enrolment->dance_class_id, 'term_id' => $next->id, 'until' => $next->ends_on]);
        }
        $practising = $people->slice(3)->values()->take(count(self::PRACTICE))
            ->map(fn (Enrolment $e, int $i) => $this->practice($e, self::PRACTICE[$i]));

        if ($star) {
            $this->starred($star, $current, $people, $practising);
        }
    }

    /**
     * The student who can log in has someone to answer, and someone who said yes to them.
     *
     * @param  Collection<int, Enrolment>  $people
     * @param  Collection<int, BoardPost>  $practising
     */
    private function starred(User $star, Term $current, Collection $people, Collection $practising): void
    {
        $practising->first()?->interests()->create(['user_id' => $star->id, 'status' => BoardInterestStatus::Accepted]);
        $mine = Enrolment::query()->with('danceClass.discipline')->where('user_id', $star->id)->where('term_id', $current->id)->whereNotNull('role')->orderBy('id')->first();
        $interested = $people->last();
        if ($mine && $interested) {
            $this->practice($mine, self::PRACTICE[0])->interests()->create(['user_id' => $interested->user_id]);
        }
    }

    /** @param  array{company: string, weekdays: list<int>, times: list<string>, goals: list<string>}  $when */
    private function practice(Enrolment $of, array $when): BoardPost
    {
        // A group for a style danced alone, where the school has one.
        $alone = $when['company'] === 'group' ? Discipline::query()->where('active', true)->where('partnered', false)->first() : null;

        return $this->post($of, $when + ($when['company'] === 'person' ? [] : ['role' => null]) + [
            'kind' => BoardKind::Practice,
            'discipline_id' => $alone->id ?? $of->danceClass->discipline_id,
            'level_id' => $alone ? null : $of->danceClass->level_id,
            'until' => CarbonImmutable::now()->addDays(BulletinBoard::PRACTICE_DAYS),
        ]);
    }

    /** @param  array<string, mixed>  $about */
    private function post(Enrolment $of, array $about): BoardPost
    {
        return BoardPost::query()->create($about + ['user_id' => $of->user_id, 'role' => $of->role ?? DanceRole::Both]);
    }
}
