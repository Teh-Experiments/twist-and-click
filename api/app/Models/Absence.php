<?php

namespace App\Models;

use App\Enums\SessionStatus;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** A student's notice that they will miss one session. In time notices earn a recovery. */
#[Fillable(['user_id', 'class_session_id', 'noticed_at', 'late', 'recorded_by'])]
#[Hidden(['created_at', 'updated_at'])]
class Absence extends Model
{
    protected $attributes = ['late' => false];

    protected function casts(): array
    {
        return ['noticed_at' => 'immutable_datetime', 'late' => 'boolean'];
    }

    /**
     * Notices for a class the student really missed: it was held, they were in
     * it that day and not on a pause. Only these earn a recovery or use up the
     * allowance, whatever changed after the notice was given. With Cancelled,
     * those that would have counted, had the school held the class.
     *
     * @param  Builder<Absence>  $query
     */
    public function scopeCounting(Builder $query, SessionStatus $status = SessionStatus::Scheduled): void
    {
        $query->whereExists(fn ($held) => $held->selectRaw('1')->from('class_sessions as held')
            ->whereColumn('held.id', 'absences.class_session_id')
            ->where('held.status', $status)
            ->whereExists(fn ($q) => $q->selectRaw('1')->from('enrolments')
                ->whereColumn('enrolments.user_id', 'absences.user_id')
                ->whereColumn('enrolments.dance_class_id', 'held.dance_class_id')
                ->whereColumn('enrolments.term_id', 'held.term_id')
                ->where(fn ($w) => $w->whereNull('enrolments.starts_on')->orWhereColumn('enrolments.starts_on', '<=', 'held.date'))
                ->where(fn ($w) => $w->whereNull('enrolments.ends_on')->orWhereColumn('enrolments.ends_on', '>=', 'held.date')))
            ->whereNotExists(fn ($q) => $q->selectRaw('1')->from('student_pauses')
                ->whereColumn('student_pauses.user_id', 'absences.user_id')
                ->whereColumn('student_pauses.starts_on', '<=', 'held.date')
                ->where(fn ($w) => $w->whereNull('student_pauses.ends_on')->orWhereColumn('student_pauses.ends_on', '>=', 'held.date'))));
    }

    /** @return BelongsTo<User, $this> */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /** @return BelongsTo<ClassSession, $this> */
    public function session(): BelongsTo
    {
        return $this->belongsTo(ClassSession::class, 'class_session_id');
    }

    /** Recorded by the school after the class started: the student did not come and said nothing. */
    public function isNoShow(ClassSession $session): bool
    {
        return $this->recorded_by !== null
            && $this->recorded_by !== $this->user_id
            && $this->noticed_at->greaterThanOrEqualTo($session->starts_at);
    }
}
