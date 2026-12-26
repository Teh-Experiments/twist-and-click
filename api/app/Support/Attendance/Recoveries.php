<?php

namespace App\Support\Attendance;

use App\Enums\Role;
use App\Enums\SessionStatus;
use App\Models\Absence;
use App\Models\RecoveryUse;
use App\Models\Setting;
use App\Models\Term;
use App\Models\User;
use App\Support\Schedule\SessionScheduler;
use Illuminate\Support\Facades\DB;

/**
 * The classes a student can make up: one for each absence they gave notice
 * of in time, until it is used or it expires.
 */
class Recoveries
{
    /** Days after a cancelled class that its lost recovery is still explained. */
    private const EXPLAINED_DAYS = 30;

    public function __construct(private readonly SessionScheduler $scheduler) {}

    /** Days after the missed class a recovery can be used, or null when they never expire. */
    public function days(): ?int
    {
        $days = Setting::loaded()?->recovery_days;

        return $days ? (int) $days : null;
    }

    /** The last day one can be used: that of the last term set up, or today when they are all over. */
    public function lastDay(): string
    {
        return max($this->scheduler->today()->toDateString(), substr((string) Term::query()->max('ends_on'), 0, 10));
    }

    /**
     * Every recovery the student earned (one per notice given in time for a
     * class they really missed), the first to expire first.
     *
     * @return list<array{absence_id: int, date: string, class: string, expires_on: ?string, used: bool}>
     */
    private function earned(User $student): array
    {
        $days = $this->days();

        return $student->absences()->where('late', false)->counting()
            ->with('session.danceClass.discipline', 'session.danceClass.level')
            ->join('class_sessions', 'class_sessions.id', '=', 'absences.class_session_id')
            ->orderBy('class_sessions.date')->orderBy('absences.id')
            ->select('absences.*')
            ->get()
            ->map(fn (Absence $a) => [
                'absence_id' => $a->id,
                'date' => $a->session->date->toDateString(),
                'class' => $a->session->danceClass->title(),
                'expires_on' => $days ? $a->session->date->addDays($days)->toDateString() : null,
                'used' => false,
            ])->values()->all();
    }

    /**
     * The recoveries a student had, or was going to have, for a class that the
     * school then cancelled: nobody missed it, so there is nothing to make up.
     *
     * @return list<array{absence_id: int, date: string, class: string, holiday: string|null}>
     */
    private function cancelled(User $student): array
    {
        $since = $this->scheduler->today()->subDays(self::EXPLAINED_DAYS)->toDateString();

        return $student->absences()->where('late', false)->counting(SessionStatus::Cancelled)
            ->whereHas('session', fn ($q) => $q->where('date', '>=', $since))
            ->with('session.danceClass.discipline', 'session.danceClass.level', 'session.holiday')->get()
            ->sortBy(fn (Absence $a) => $a->session->starts_at)
            ->map(fn (Absence $a) => [
                'absence_id' => $a->id,
                'date' => $a->session->date->toDateString(),
                'class' => $a->session->danceClass->title(),
                'holiday' => $a->session->holiday?->name,
            ])->values()->all();
    }

    /** @return list<string> the days the student used one, in order */
    private function usedOn(User $student): array
    {
        return $student->recoveryUses()->orderBy('used_on')->pluck('used_on')->map(fn ($d) => $d->toDateString())->values()->all();
    }

    /**
     * Marks the recoveries that these uses take up. Each takes the one that
     * expires first among those still valid that day. A use with none valid
     * was recorded before the expiry rule changed: it still takes one up.
     *
     * @param  list<array{absence_id: int, date: string, class: string, expires_on: ?string, used: bool}>  $items
     * @param  list<string>  $days  in order
     * @return array{items: list<array{absence_id: int, date: string, class: string, expires_on: ?string, used: bool}>, valid: int, placed: int} how many uses found a valid one, and how many any
     */
    private function takeUp(array $items, array $days): array
    {
        [$valid, $placed] = [0, 0];
        foreach ($days as $day) {
            $open = array_filter($items, fn (array $i) => ! $i['used']);
            $inTime = array_filter($open, fn (array $i) => $i['expires_on'] === null || $i['expires_on'] >= $day);
            $pick = array_key_first($inTime) ?? array_key_first($open);
            if ($pick === null) {
                continue;
            }
            $items = array_values(array_replace($items, [$pick => ['used' => true] + $items[$pick]]));
            $placed++;
            $valid += $inTime ? 1 : 0;
        }

        return ['items' => $items, 'valid' => $valid, 'placed' => $placed];
    }

    /** @return list<array{absence_id: int, date: string, class: string, expires_on: ?string, used: bool}> every recovery earned, and whether a use took it up */
    private function ledger(User $student): array
    {
        return $this->takeUp($this->earned($student), $this->usedOn($student))['items'];
    }

    /**
     * Is there a recovery for one more use that day? The uses recorded
     * already, later ones too, must all keep theirs.
     */
    private function hasRecoveryFor(User $student, string $day): bool
    {
        [$items, $days] = [$this->earned($student), $this->usedOn($student)];
        $now = $this->takeUp($items, $days);
        $days[] = $day;
        sort($days);
        $then = $this->takeUp($items, $days);

        return $then['valid'] === $now['valid'] + 1 && $then['placed'] === $now['placed'] + 1;
    }

    /** Did they use the recovery this notice gave them? Without it, one of their uses would have none. */
    public function spent(Absence $absence): bool
    {
        if ($absence->late || ($days = $this->usedOn($absence->user)) === []) {
            return false;
        }
        $items = $this->earned($absence->user);
        $now = $this->takeUp($items, $days);
        $without = $this->takeUp(array_values(array_filter($items, fn (array $i) => $i['absence_id'] !== $absence->id)), $days);

        return $without['valid'] < $now['valid'] || $without['placed'] < $now['placed'];
    }

    /** Have they used more recoveries than they have earned? The next one they earn is then used at once. */
    public function owes(User $student): bool
    {
        $days = $this->usedOn($student);

        return $days !== [] && $this->takeUp($this->earned($student), $days)['placed'] < count($days);
    }

    /**
     * Recoveries earned, used, lost and still available, the available ones
     * with when they expire, and the uses newest first.
     *
     * @return array{
     *   recoveries: int,
     *   recoveries_earned: int,
     *   recoveries_used: int,
     *   recoveries_expired: int,
     *   recovery_days: int|null,
     *   available_recoveries: list<array{absence_id: int, date: string, class: string, expires_on: string|null, expires_soon: bool}>,
     *   cancelled_recoveries: list<array{absence_id: int, date: string, class: string, holiday: string|null}>,
     *   recovery_uses: list<array{id: int, used_on: string, note: string|null}>
     * }
     */
    public function summary(User $student): array
    {
        $today = $this->scheduler->today()->toDateString();
        $soon = $this->scheduler->today()->addDay()->toDateString();
        $items = collect($this->ledger($student));
        $open = $items->where('used', false);
        $available = $open->filter(fn ($i) => $i['expires_on'] === null || $i['expires_on'] >= $today);
        $uses = $student->recoveryUses()->orderByDesc('used_on')->orderByDesc('id')->get();

        return [
            // What the student can still use.
            'recoveries' => $available->count(),
            'recoveries_earned' => $items->count(),
            'recoveries_used' => $uses->count(),
            'recoveries_expired' => $open->count() - $available->count(),
            // Null when recoveries never expire.
            'recovery_days' => $this->days(),
            /**
             * The available ones, the first to expire first.
             *
             * @var list<array{absence_id: int, date: string, class: string, expires_on: string|null, expires_soon: bool}>
             */
            'available_recoveries' => $available->map(fn ($i) => [
                'absence_id' => $i['absence_id'],
                'date' => $i['date'],
                'class' => $i['class'],
                'expires_on' => $i['expires_on'],
                // Less than two days left: it expires at the end of today or tomorrow.
                'expires_soon' => $i['expires_on'] !== null && $i['expires_on'] <= $soon,
            ])->values()->all(),
            // Gone because the school cancelled the class, with the holiday's name if it was one.
            'cancelled_recoveries' => $this->cancelled($student),
            'recovery_uses' => $uses->map(fn (RecoveryUse $u) => [
                'id' => $u->id,
                'used_on' => $u->used_on->toDateString(),
                'note' => $u->note,
            ])->values()->all(),
        ];
    }

    /** A manager marks one recovery as used. One must still be valid on that day. */
    public function use(User $student, string $usedOn, ?string $note, User $manager): RecoveryUse
    {
        // One at a time per student: two sent at once must not both use the last one.
        return DB::transaction(function () use ($student, $usedOn, $note, $manager) {
            // Their data may have just been deleted: no note about them from then on.
            abort_unless(User::lock($student->id)->get($student->id)?->hasRole(Role::Student) ?? false, 404);
            abort_unless($this->hasRecoveryFor($student, $usedOn), 422, __('absences.no_recoveries'));

            return $student->recoveryUses()->create([
                'used_on' => $usedOn,
                'note' => $note,
                'recorded_by' => $manager->id,
            ]);
        }, attempts: 3);
    }
}
