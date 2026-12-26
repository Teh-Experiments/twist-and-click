<?php

namespace App\Http\Controllers\Manager;

use App\Enums\Role;
use App\Http\Controllers\Controller;
use App\Http\Resources\SessionResource;
use App\Models\ClassSession;
use App\Rules\PlainName;
use App\Support\Schedule\Substitutes;
use App\Support\Schedule\Timetable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

/** Who teaches one date of a weekly class. */
class SessionTeachersController extends Controller
{
    public function __construct(private readonly Substitutes $substitutes) {}

    /**
     * The teachers to choose from: what else each one teaches at that hour,
     * and who said they can't teach this date.
     */
    public function index(ClassSession $session): JsonResponse
    {
        return response()->json(['data' => $this->substitutes->choices($session)]);
    }

    /**
     * Accounts, the name of someone without one, or both; neither puts its
     * usual teachers back. With "notify", the teachers it changes for are
     * told by email, with an optional note.
     */
    public function update(Request $request, ClassSession $session): JsonResponse
    {
        $data = $request->validate([
            'teacher_ids' => ['present', 'array', 'max:10'],
            'teacher_ids.*' => ['integer', 'distinct', Rule::exists('users', 'id')->where('role', Role::Teacher->value)->whereNull('erased_at')],
            'teacher_name' => ['nullable', 'string', 'max:120', new PlainName],
            'note' => ['sometimes', 'nullable', 'string', 'max:500'],
            'notify' => ['sometimes', 'boolean'],
        ]);
        [$session, $emails] = Timetable::change(function () use ($request, $session, $data) {
            $session = ClassSession::query()
                ->with(['danceClass.discipline', 'danceClass.level', 'danceClass.room', 'holiday'])->findOrFail($session->id);
            $changed = $this->substitutes->change($session, array_map(intval(...), array_values($data['teacher_ids'])), $data['teacher_name'] ?? null);

            return [$session, $request->boolean('notify') ? $this->substitutes->notify($session, $changed, $data['note'] ?? null) : null];
        });

        return (new SessionResource($session))->additional([
            /** @var array{teachers: int, mail_configured: bool}|null */
            'emails' => $emails,
        ])->response();
    }
}
