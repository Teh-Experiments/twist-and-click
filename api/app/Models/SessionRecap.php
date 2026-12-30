<?php

namespace App\Models;

use App\Support\Recaps\RecapFiles;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;

/**
 * The recap of a class date: a video, notes, or both. Without a video there
 * is no "file". While one uploads, "received" says how many bytes are in;
 * only a "ready" recap is shown to anybody. Deleting the row deletes its
 * file. When a class or term is deleted the database drops the row by
 * itself, and the daily cleanup finds the file (RecapCleanup).
 */
#[Fillable(['class_session_id', 'user_id', 'state', 'file', 'size', 'received', 'duration_seconds', 'note', 'published_at'])]
class SessionRecap extends Model
{
    public const UPLOADING = 'uploading';

    public const READY = 'ready';

    protected $attributes = ['state' => self::UPLOADING, 'received' => 0];

    protected function casts(): array
    {
        return [
            'size' => 'integer',
            'received' => 'integer',
            'duration_seconds' => 'integer',
            'published_at' => 'immutable_datetime',
        ];
    }

    protected static function booted(): void
    {
        static::deleted(fn (self $recap) => $recap->file === null ? null : app(RecapFiles::class)->delete($recap->file));
    }

    /** @return BelongsTo<ClassSession, $this> */
    public function session(): BelongsTo
    {
        return $this->belongsTo(ClassSession::class, 'class_session_id');
    }

    /** @return BelongsTo<User, $this> */
    public function author(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    /** @return HasOne<RecapPoster, $this> */
    public function poster(): HasOne
    {
        return $this->hasOne(RecapPoster::class);
    }

    public function isReady(): bool
    {
        return $this->state === self::READY;
    }
}
