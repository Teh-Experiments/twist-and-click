<?php

namespace App\Support\Attendance;

use App\Models\Absence;
use App\Models\Challenge;
use App\Models\ClassSession;
use App\Models\DanceClass;
use App\Models\Discipline;
use App\Models\Enrolment;
use App\Models\Level;
use App\Models\RecoveryUse;
use App\Models\Room;
use App\Models\SessionVisitor;
use App\Models\Setting;
use App\Models\SpotClaim;
use App\Models\StudentPause;
use App\Models\Term;
use App\Support\Schedule\SessionScheduler;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * Keeps the figures counted from everyone's attendance (term statistics,
 * students drifting away, challenges) until something they count from
 * changes. Working them out reads every class held in weeks or months, so
 * opening the same page again should not do it again.
 *
 * What they count from changes when a row of one of these tables is saved or
 * deleted (seen through the models, and through the tables' sizes and
 * latest updated_at for writes that skip the models), when another class
 * starts and when the school's day changes.
 */
class AttendanceCache
{
    /** @var list<class-string<Model>> */
    private const MODELS = [
        Absence::class, Challenge::class, ClassSession::class, DanceClass::class, Discipline::class, Enrolment::class,
        Level::class, RecoveryUse::class, Room::class, SessionVisitor::class, Setting::class, SpotClaim::class, StudentPause::class, Term::class,
    ];

    private const TABLES = [
        'absences', 'challenges', 'class_sessions', 'dance_classes', 'disciplines', 'enrolments',
        'levels', 'recovery_uses', 'rooms', 'session_visitors', 'settings', 'spot_claims', 'student_pauses', 'terms',
    ];

    /** Set to a new value by the first change in each request, so other requests see it. */
    private const CHANGED = 'attendance-figures:changed';

    /** Kept at most this long, even when nothing seems to have changed. */
    private const MINUTES = 60;

    /** Changes made in this process: a later read in it never gets older figures. */
    private static int $changes = 0;

    private ?string $version = null;

    private int $versionAt = -1;

    public function __construct(private readonly SessionScheduler $scheduler) {}

    /** Listens to the models the figures are counted from. */
    public static function watch(): void
    {
        foreach (self::MODELS as $model) {
            $model::saved(fn () => self::changed());
            $model::deleted(fn () => self::changed());
        }
    }

    public static function changed(): void
    {
        if (self::$changes++ === 0) {
            rescue(fn () => Cache::forever(self::CHANGED, (string) Str::ulid()), report: false);
        }
    }

    /**
     * The figures kept under this name, or freshly counted ones.
     *
     * @template T
     *
     * @param  callable(): T  $count
     * @return T
     */
    public function remember(string $name, callable $count): mixed
    {
        $key = 'attendance-figures:'.$name;
        $version = $this->version();
        $kept = rescue(fn () => Cache::get($key), report: false);
        if (is_array($kept) && ($kept['version'] ?? null) === $version) {
            return $kept['value'];
        }
        $value = $count();
        rescue(fn () => Cache::put($key, ['version' => $version, 'value' => $value], now()->addMinutes(self::MINUTES)), report: false);

        return $value;
    }

    private function version(): string
    {
        if ($this->version !== null && $this->versionAt === self::$changes) {
            return $this->version;
        }
        $this->versionAt = self::$changes;
        $query = DB::table('class_sessions')->where('starts_at', '<=', CarbonImmutable::now())
            ->selectRaw("'started' as t, count(*) as n, max(starts_at) as at");
        foreach (self::TABLES as $table) {
            $query->unionAll(fn (Builder $q) => $q->from($table)->selectRaw('? as t, count(*) as n, max(updated_at) as at', [$table]));
        }
        $rows = $query->get()->map(fn (object $r) => $r->t.':'.$r->n.':'.$r->at)->implode('|');

        return $this->version = md5(implode('|', [
            $rows, $this->scheduler->today()->toDateString(), rescue(fn () => Cache::get(self::CHANGED), report: false), self::$changes,
        ]));
    }
}
