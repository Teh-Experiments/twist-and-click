<?php

namespace App\Support\Privacy;

use App\Enums\Role;
use App\Models\Setting;
use App\Models\User;
use App\Support\Security\Audit;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;

/**
 * Students who left long ago. A school can choose, in Settings > School
 * rules, to have their personal data deleted by itself after a number of
 * years, so it keeps nobody's details for ever. "Left" means: deactivated,
 * with no class in a term that ended since, and an account nobody has
 * touched since. Off unless the school turns it on.
 */
class FormerStudents
{
    /** In one day; the rest follow on the next days. */
    private const AT_ONCE = 200;

    public function __construct(private readonly ErasePerson $erase) {}

    /** Deletes the personal data of those whose time has come. Returns how many. */
    public function eraseDue(): int
    {
        $years = Setting::current()->erase_former_after_years;
        if ($years === null || $years < 1) {
            return 0;
        }
        $done = 0;
        foreach ($this->leftBefore(CarbonImmutable::now()->subYears($years))->limit(self::AT_ONCE)->get() as $student) {
            $done += (int) $this->erase->erase($student);
        }
        if ($done > 0) {
            Audit::record('former_students_deleted', detail: (string) $done);
        }

        return $done;
    }

    /** @return Builder<User> */
    public function leftBefore(CarbonImmutable $day): Builder
    {
        return User::query()->where('role', Role::Student->value)->where('active', false)->whereNull('erased_at')
            ->where('updated_at', '<', $day)
            ->whereDoesntHave('enrolments', fn (Builder $enrolments) => $enrolments
                ->whereHas('term', fn (Builder $term) => $term->where('ends_on', '>=', $day->toDateString())))
            ->orderBy('id');
    }
}
