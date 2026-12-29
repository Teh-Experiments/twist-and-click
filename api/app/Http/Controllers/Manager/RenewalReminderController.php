<?php

namespace App\Http\Controllers\Manager;

use App\Enums\NoticeGroup;
use App\Enums\Role;
use App\Http\Controllers\Controller;
use App\Mail\RenewalReminder;
use App\Models\RenewalAnswer;
use App\Models\Term;
use App\Models\User;
use App\Support\Enrolment\StudentList;
use App\Support\Push\Notices;
use App\Support\Schedule\SessionScheduler;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * Emails the students a manager picks a reminder to sign up for a term (the
 * next one, usually), with an optional note. Only active students who are
 * not in any class of that term, and not marked as leaving in the guide to
 * change terms, get it: the rest count as skipped, and so do those reminded
 * less than a minute ago.
 */
class RenewalReminderController extends Controller
{
    public function store(Request $request, StudentList $list, SessionScheduler $scheduler, Notices $notices): JsonResponse
    {
        $data = $request->validate([
            'term_id' => ['required', 'integer', 'exists:terms,id'],
            'ids' => ['required', 'array', 'min:1', 'max:100'],
            'ids.*' => ['integer'],
            'note' => ['nullable', 'string', 'max:1000'],
        ]);
        $term = Term::query()->findOrFail((int) $data['term_id']);
        $today = $scheduler->today();
        abort_if($term->ends_on->lessThan($today), 422, __('students.term_ended'));

        $previous = $list->previousTerm($term);
        $ids = array_values(array_unique($data['ids']));
        $note = trim((string) ($data['note'] ?? ''));
        $sent = DB::transaction(function () use ($ids, $list, $term, $today, $previous, $note, $notices) {
            // The same reminder sent from two pages at once is one email.
            User::lock(...$ids);
            $students = $this->toRemind($ids, $list, $term, $today, $previous);
            foreach ($students as $student) {
                // Of no use once the term is over.
                $told = $notices->tell($student, new RenewalReminder($term, $note === '' ? null : $note), NoticeGroup::Reminders, 'renewal', $term->ends_on->endOfDay());
                if ($previous && Notices::leaves($told)) {
                    RenewalAnswer::query()->updateOrCreate(
                        ['term_id' => $previous->id, 'user_id' => $student->id],
                        ['reminded_at' => CarbonImmutable::now()],
                    );
                }
            }

            return $students->count();
        }, attempts: 3);

        return response()->json(['sent' => $sent, 'skipped' => count($ids) - $sent]);
    }

    /**
     * @param  list<int>  $ids
     * @return Collection<int, User>
     */
    private function toRemind(array $ids, StudentList $list, Term $term, CarbonImmutable $today, ?Term $previous): Collection
    {
        return User::query()
            ->whereIn('id', $ids)
            ->where('role', Role::Student)
            ->where('active', true)
            // A place given from a waiting list says nothing of their other classes (TermChange).
            ->whereDoesntHave('enrolments', fn ($q) => $list->inTerm($q, $term, $today)->where('from_waitlist', false))
            ->when($previous, fn ($q) => $q->whereNotIn('id', RenewalAnswer::query()
                ->where('term_id', $previous->id)
                ->where(fn ($w) => $w->where('going_on', false)->orWhere('reminded_at', '>', CarbonImmutable::now()->subMinute()))
                ->select('user_id')))
            ->get();
    }
}
