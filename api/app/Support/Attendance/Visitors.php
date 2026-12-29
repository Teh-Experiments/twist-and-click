<?php

namespace App\Support\Attendance;

use App\Enums\SessionStatus;
use App\Models\ClassSession;
use App\Models\Enrolment;
use App\Models\SessionVisitor;
use App\Models\SpotClaim;
use App\Models\User;
use App\Support\Enrolment\EnrolmentRules;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * People who come to one class date only and have no account, such as a
 * dancer visiting from another city. They count as coming, in their role,
 * even when that takes the date over the room's places: the school decided
 * to let them in. They take no place in the term and are in no one's
 * attendance. The app has no way to write to them.
 */
class Visitors
{
    public function __construct(private readonly EnrolmentRules $rules, private readonly SpotAlerts $alerts, private readonly SessionRoster $roster) {}

    /**
     * What to ask before adding someone called like a student already on the
     * list of the date: the same person twice, or two with one name? Null
     * when there is nothing to ask.
     */
    public function question(ClassSession $session, string $name): ?string
    {
        if ($session->status !== SessionStatus::Scheduled) {
            return null;
        }
        $roster = $this->roster->of($session);
        /** @var Collection<int, Enrolment|SpotClaim> $students */
        $students = collect([...$roster->enrolments, ...$roster->paused, ...$roster->claims]);
        $same = $students->first(fn (Enrolment|SpotClaim $one) => self::sameName($one->user->name, $name));

        return $same ? (string) __('school.visitor_is_student', ['name' => $same->user->name]) : null;
    }

    /** However it is typed: capitals and spaces make no other person. */
    private static function sameName(string $one, string $other): bool
    {
        return mb_strtolower(Str::squish($one)) === mb_strtolower(Str::squish($other));
    }

    /**
     * Writes one down, before the class or after it. The date is held
     * meanwhile, so two people at the desk don't add the same one twice.
     *
     * @param  array<string, mixed>  $data  name, role and note, and a price
     * @param  bool  $priced  whether it must be known what they pay
     */
    public function add(ClassSession $session, array $data, User $staff, bool $priced = false): SessionVisitor
    {
        $visitor = DB::transaction(function () use ($session, $data, $staff, $priced) {
            $session = ClassSession::query()->lockForUpdate()->findOrFail($session->id);
            abort_if($session->status !== SessionStatus::Scheduled, 422, __('school.visitor_cancelled'));
            $role = $this->rules->roleFor($session->danceClass, $data['role'] ?? null);
            $name = Str::squish($data['name']);
            $same = $session->visitors()->pluck('name')->contains(fn (string $other) => self::sameName($other, $name));
            if ($same) {
                throw ValidationException::withMessages(['name' => __('school.visitor_listed', ['name' => $name])]);
            }

            $price = $data['price'] ?? null;
            if ($priced) {
                $this->ensurePriced($session, $price);
            }

            return $session->visitors()->create(['name' => $name, 'role' => $role, 'note' => $data['note'] ?? null, 'price' => $price, 'added_by' => $staff->id]);
        }, attempts: 3);
        $this->rolesChanged($session);

        return $visitor;
    }

    /** Changes what a visitor pays; null is the class's price for a single class, if it has one. */
    public function price(SessionVisitor $visitor, float|int|string|null $price): void
    {
        $this->ensurePriced($visitor->session, $price);
        $visitor->update(['price' => $price]);
    }

    private function ensurePriced(ClassSession $session, float|int|string|null $price): void
    {
        if ($price === null && $session->term->visitPriceOf($session->dance_class_id) === null) {
            throw ValidationException::withMessages(['price' => __('school.visitor_price')]);
        }
    }

    public function remove(SessionVisitor $visitor): void
    {
        $session = $visitor->session;
        $visitor->delete();
        $this->rolesChanged($session);
    }

    /** One more or one fewer of a role can open a spot: tell whoever waits for it. */
    private function rolesChanged(ClassSession $session): void
    {
        if ($session->starts_at->isFuture()) {
            $this->alerts->soon($session);
        }
    }
}
