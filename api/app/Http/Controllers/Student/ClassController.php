<?php

namespace App\Http\Controllers\Student;

use App\Http\Controllers\Controller;
use App\Http\Resources\ClassSummary;
use App\Http\Resources\EnrolmentResource;
use App\Http\Resources\SessionResource;
use App\Models\DanceClass;
use App\Support\Progress\StudentClasses;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** A student's "My classes": the list, and one class date by date. */
class ClassController extends Controller
{
    /**
     * @response array{
     *   current: list<array{
     *     enrolment: EnrolmentResource,
     *     change: array{
     *       from_date: string,
     *       weekday: int,
     *       starts_at: string,
     *       duration_minutes: int,
     *       room: array{id: int, name: string}
     *     }|null,
     *     next: (SessionResource&array{
     *       my_role: 'leader'|'follower'|'both'|null,
     *       deadline: string,
     *       can_report: bool,
     *       can_withdraw: bool,
     *       limit_reached: bool,
     *       recovery_owed: bool,
     *       paused: bool,
     *       absence: array{id: int, late: bool, kept_because: 'school'|'deadline'|'recovery'|null, noticed_at: string}|null,
     *       my_spot: array{id: int, role: 'leader'|'follower'}|null,
     *       partner: array{name: string, coming: bool|null}|null
     *     })|null,
     *     stats: array{
     *       notices: int,
     *       late: int,
     *       left: int,
     *       held: int,
     *       danced: int,
     *       attendance: float|null,
     *       minutes: int
     *     },
     *     dates: list<array{
     *       id: int,
     *       date: string,
     *       state: 'danced'|'notice'|'late'|'no_show'|'cancelled'|'ahead'|'away'
     *     }>
     *   }>,
     *   past: list<array{
     *     class: ClassSummary,
     *     term: array{id: int, name: string},
     *     from: string,
     *     until: string,
     *     held: int,
     *     danced: int,
     *     attendance: float|null,
     *     minutes: int
     *   }>,
     *   absence_limit: array{max: int, used: array<string, int>}|null,
     *   timezone: string
     * }
     */
    public function index(Request $request, StudentClasses $classes): JsonResponse
    {
        return response()->json($classes->overview($request->user()));
    }

    /**
     * One of their classes, in the term asked for or the one running; others are not found.
     *
     * @response array{
     *   enrolment: EnrolmentResource,
     *   change: array{
     *     from_date: string,
     *     weekday: int,
     *     starts_at: string,
     *     duration_minutes: int,
     *     room: array{id: int, name: string}
     *   }|null,
     *   stats: array{
     *     notices: int,
     *     late: int,
     *     left: int,
     *     held: int,
     *     danced: int,
     *     attendance: float|null,
     *     minutes: int
     *   },
     *   sessions: list<array{
     *     outcome: 'danced'|'notice'|'late'|'no_show'|null,
     *     my_role: 'leader'|'follower'|'both'|null,
     *     deadline: string,
     *     can_report: bool,
     *     can_withdraw: bool,
     *     limit_reached: bool,
     *     recovery_owed: bool,
     *     paused: bool,
     *     absence: array{id: int, late: bool, kept_because: 'school'|'deadline'|'recovery'|null, noticed_at: string}|null,
     *     my_spot: array{id: int, role: 'leader'|'follower'}|null,
     *     partner: array{name: string, coming: bool|null}|null,
     *     id: int,
     *     term_id: int,
     *     date: string,
     *     start: string,
     *     end: string,
     *     starts_at: string,
     *     ends_at: string,
     *     status: 'scheduled'|'cancelled',
     *     cancel_reason: 'holiday'|'manual'|null,
     *     holiday: array{id: int, name: string}|null,
     *     open_spots_blocked: bool,
     *     usual: array{start: string, end: string, duration_minutes: int, room: array{id: int, name: string}}|null,
     *     class: ClassSummary
     *   }>,
     *   terms: list<array{id: int, name: string, starts_on: string, held: int, danced: int, attendance: float|null, minutes: int}>,
     *   all_time: array{held: int, danced: int, attendance: float|null, minutes: int, since: string|null},
     *   absence_limit: array{max: int, used: array<string, int>}|null,
     *   timezone: string
     * }
     */
    public function show(Request $request, DanceClass $class, StudentClasses $classes): JsonResponse
    {
        $data = $request->validate(['term_id' => ['sometimes', 'integer']]);
        $detail = $classes->detail($request->user(), $class, isset($data['term_id']) ? (int) $data['term_id'] : null);
        abort_if($detail === null, 404);

        return response()->json($detail);
    }
}
