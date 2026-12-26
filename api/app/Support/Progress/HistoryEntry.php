<?php

namespace App\Support\Progress;

use App\Models\Absence;
use App\Models\ClassSession;
use App\Models\DanceClass;
use App\Models\Enrolment;
use App\Models\SpotClaim;
use App\Support\Schedule\TeacherAccess;
use Carbon\CarbonImmutable;

/**
 * One line of a student's dance history: a class of theirs that was held, an
 * open spot they covered, or a recovery they used.
 */
final readonly class HistoryEntry
{
    public const KIND_CLASS = 'class';

    public const KIND_SPOT = 'spot';

    public const KIND_RECOVERY = 'recovery';

    public const DANCED = 'danced';

    /** Missed with a notice given in time. */
    public const NOTICE = 'notice';

    /** Missed with a late notice. */
    public const LATE = 'late';

    /** Missed without a word: the school recorded it after the class started. */
    public const NO_SHOW = 'no_show';

    public function __construct(
        public string $kind,
        public string $outcome,
        /** The school's local date, as Y-m-d. */
        public string $date,
        /** When it started; for a recovery, when its day began at the school. */
        public CarbonImmutable $at,
        public ?ClassSession $session = null,
        public ?Enrolment $enrolment = null,
        public ?Absence $absence = null,
        public ?SpotClaim $claim = null,
    ) {}

    public static function ofClass(ClassSession $session, Enrolment $enrolment, ?Absence $absence): self
    {
        $outcome = match (true) {
            $absence === null => self::DANCED,
            TeacherAccess::isNoShow($absence, $session) => self::NO_SHOW,
            $absence->late => self::LATE,
            default => self::NOTICE,
        };

        return new self(self::KIND_CLASS, $outcome, $session->date->toDateString(), $session->starts_at, $session, $enrolment, $absence);
    }

    public static function ofSpot(SpotClaim $claim): self
    {
        return new self(self::KIND_SPOT, self::DANCED, $claim->session->date->toDateString(), $claim->session->starts_at, $claim->session, claim: $claim);
    }

    public static function ofRecovery(CarbonImmutable $usedOn, string $timezone): self
    {
        $date = $usedOn->toDateString();

        return new self(self::KIND_RECOVERY, self::DANCED, $date, CarbonImmutable::parse($date, $timezone)->utc());
    }

    public function danced(): bool
    {
        return $this->outcome === self::DANCED;
    }

    public function isClass(): bool
    {
        return $this->kind === self::KIND_CLASS;
    }

    public function isSpot(): bool
    {
        return $this->kind === self::KIND_SPOT;
    }

    /** The Monday of its week, as Y-m-d. */
    public function week(): string
    {
        return CarbonImmutable::parse($this->date)->startOfWeek(CarbonImmutable::MONDAY)->toDateString();
    }

    /** Its calendar month, as Y-m. */
    public function month(): string
    {
        return substr($this->date, 0, 7);
    }

    public function danceClass(): ?DanceClass
    {
        return $this->session?->danceClass;
    }

    /** How long the class lasted; a recovery has no class, so none. */
    public function minutes(): int
    {
        return $this->session ? (int) $this->session->starts_at->diffInMinutes($this->session->ends_at) : 0;
    }

    /** The role danced: leader, follower or both; null where there are no roles. */
    public function role(): ?string
    {
        return ($this->claim ? $this->claim->role : $this->enrolment?->role)?->value;
    }
}
