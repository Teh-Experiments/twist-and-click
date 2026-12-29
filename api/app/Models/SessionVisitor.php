<?php

namespace App\Models;

use App\Enums\DanceRole;
use App\Support\Privacy\ErasePerson;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Casts\Attribute;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** Someone without an account who comes to one class date only. */
#[Fillable(['class_session_id', 'name', 'role', 'note', 'price', 'added_by'])]
#[Hidden(['created_at', 'updated_at'])]
class SessionVisitor extends Model
{
    /**
     * Someone whose data was deleted is called so in the reader's language.
     *
     * @return Attribute<string, never>
     */
    protected function name(): Attribute
    {
        return Attribute::get(fn (?string $value) => ErasePerson::shown((string) $value));
    }

    protected function casts(): array
    {
        return ['role' => DanceRole::class, 'price' => 'float'];
    }

    /** @return BelongsTo<ClassSession, $this> */
    public function session(): BelongsTo
    {
        return $this->belongsTo(ClassSession::class, 'class_session_id');
    }
}
