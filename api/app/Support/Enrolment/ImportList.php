<?php

namespace App\Support\Enrolment;

use App\Models\User;
use App\Rules\EmailWithDomain;
use App\Rules\PlainName;
use Illuminate\Support\Facades\Validator;

/**
 * The students in a spreadsheet: who can be created, and which rows are left
 * out and why. The import and its preview both read the list here, so the
 * preview promises what the import does.
 */
class ImportList
{
    /**
     * @param  list<array{name: string, email: string, phone: string|null}>  $students
     * @param  list<array{row: int, email: string, reason: 'invalid'|'exists'|'duplicate'}>  $skipped
     */
    private function __construct(public readonly array $students, public readonly array $skipped) {}

    /** @param  array<int, array<string, mixed>>  $rows */
    public static function read(array $rows): self
    {
        $existing = User::query()->pluck('email')->map(fn ($e) => mb_strtolower($e))->flip();
        $students = [];
        $skipped = [];

        foreach (array_values($rows) as $i => $row) {
            $student = [
                'name' => self::text($row['name'] ?? ''),
                'email' => mb_strtolower(self::text($row['email'] ?? '')),
                'phone' => self::text($row['phone'] ?? '') ?: null,
            ];
            $rules = Validator::make($student, [
                'name' => ['required', 'string', 'max:120', new PlainName],
                'email' => ['required', 'email', 'max:255', new EmailWithDomain],
                'phone' => ['nullable', 'string', 'max:40'],
            ]);
            $reason = match (true) {
                $rules->fails() => 'invalid',
                $existing->has($student['email']) => 'exists',
                isset($students[$student['email']]) => 'duplicate',
                default => null,
            };
            if ($reason) {
                $skipped[] = ['row' => $i, 'email' => $student['email'], 'reason' => $reason];
            } else {
                $students[$student['email']] = $student;
            }
        }

        return new self(array_values($students), $skipped);
    }

    /** A cell's text; anything that isn't one (a list) counts as empty. */
    private static function text(mixed $cell): string
    {
        return is_scalar($cell) ? trim((string) $cell) : '';
    }
}
