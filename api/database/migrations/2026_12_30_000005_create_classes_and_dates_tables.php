<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** The weekly classes, each of their dates, and who teaches them. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('dance_classes', function (Blueprint $table) {
            $table->id();
            $table->foreignId('discipline_id')->constrained()->restrictOnDelete();
            $table->foreignId('level_id')->constrained()->restrictOnDelete();
            $table->foreignId('room_id')->constrained()->restrictOnDelete();
            // ISO weekday: 1 = Monday ... 7 = Sunday.
            $table->unsignedTinyInteger('weekday');
            // "HH:MM" on the clock of the school, not UTC.
            $table->string('starts_at', 5);
            $table->unsignedSmallInteger('duration_minutes');
            // Its first day, for a class added to start later. Null: since it was added.
            $table->date('starts_on')->nullable();
            // Someone without an account, by name. Those with one are in class_teacher.
            $table->string('teacher_name', 120)->nullable();
            $table->boolean('open_spots_blocked')->default(false);
            $table->boolean('active')->default(true);
            $table->timestamps();
            $table->index(['room_id', 'weekday']);
        });

        Schema::create('class_teacher', function (Blueprint $table) {
            $table->foreignId('dance_class_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->primary(['dance_class_id', 'user_id']);
            $table->index('user_id');
        });

        // A new day, time or room from a date to come. It waits here until that
        // date; the class's dates after it already follow it.
        Schema::create('class_schedule_changes', function (Blueprint $table) {
            $table->id();
            // One at a time per class.
            $table->foreignId('dance_class_id')->unique()->constrained()->cascadeOnDelete();
            $table->date('from_date');
            // The same fields as in dance_classes.
            $table->foreignId('room_id')->constrained()->restrictOnDelete();
            $table->unsignedTinyInteger('weekday');
            $table->string('starts_at', 5);
            $table->unsignedSmallInteger('duration_minutes');
            $table->timestamps();
            $table->index('from_date');
        });

        Schema::create('class_sessions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('dance_class_id')->constrained()->cascadeOnDelete();
            $table->foreignId('term_id')->constrained()->cascadeOnDelete();
            // The day at the school, used for holidays and calendars.
            $table->date('date');
            // Start and end in UTC.
            $table->dateTime('starts_at');
            $table->dateTime('ends_at');
            // scheduled or cancelled (App\Enums\SessionStatus).
            $table->string('status', 20)->default('scheduled');
            // holiday or manual; null when scheduled.
            $table->string('cancel_reason', 20)->nullable();
            $table->foreignId('holiday_id')->nullable()->constrained()->nullOnDelete();
            $table->boolean('open_spots_blocked')->default(false);
            // Its room, only when it is not the class's room now. No foreign key, so RoomController empties it when the room goes.
            $table->unsignedBigInteger('room_id')->nullable();

            // What a manager set for this date alone; null when it follows its class.
            // starts_at, ends_at and room_id already count these in. The time is
            // "HH:MM" at the school, as in dance_classes. No foreign key either.
            $table->string('own_starts_at', 5)->nullable();
            $table->unsignedSmallInteger('own_duration_minutes')->nullable();
            $table->unsignedBigInteger('own_room_id')->nullable();
            // Someone without an account, by name. Those with one are in class_session_teacher.
            $table->string('own_teacher_name', 120)->nullable();

            // What a date already held was, once its class changes level, style or
            // teachers. A level belongs to one discipline, so it says both (null: the
            // class's). The teachers go where those of one date alone are
            // (own_teacher_name and class_session_teacher), marked as the usual ones.
            $table->foreignId('kept_level_id')->nullable()->constrained('levels')->restrictOnDelete();
            $table->boolean('teachers_kept')->default(false);
            $table->timestamps();
            $table->unique(['dance_class_id', 'date']);
            $table->index(['date', 'status']);
            // For statistics: a term's dates that went ahead, and every date that has started.
            $table->index(['status', 'term_id', 'starts_at']);
            $table->index('starts_at');
        });

        Schema::create('class_session_teacher', function (Blueprint $table) {
            $table->foreignId('class_session_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->primary(['class_session_id', 'user_id']);
        });

        // A teacher says they can't teach one date of their class.
        Schema::create('teacher_absences', function (Blueprint $table) {
            $table->id();
            $table->foreignId('class_session_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('note', 500)->nullable();
            // When a manager said it is sorted out (someone else teaches it, say).
            $table->dateTime('handled_at')->nullable();
            $table->timestamps();
            $table->unique(['class_session_id', 'user_id']);
        });

        // Dates to come that a change of a term or a class took away, with what a
        // mistake put right must bring back (App\Support\Schedule\RemovedDates).
        Schema::create('removed_dates', function (Blueprint $table) {
            $table->id();
            $table->foreignId('dance_class_id')->constrained()->cascadeOnDelete();
            $table->date('date');
            // By hand, not by a holiday: that depends on the holidays there are.
            $table->boolean('cancelled')->default(false);
            $table->timestamps();
            $table->unique(['dance_class_id', 'date']);
        });

        // Who had said they can't come to one of those dates, or can't teach it.
        Schema::create('removed_date_notices', function (Blueprint $table) {
            $table->id();
            $table->foreignId('removed_date_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            // A teacher's (teacher_absences) or a student's (absences), with what those have.
            $table->boolean('teaches');
            $table->string('note', 500)->nullable();
            $table->dateTime('handled_at')->nullable();
            $table->dateTime('noticed_at')->nullable();
            $table->boolean('late')->default(false);
            $table->foreignId('recorded_by')->nullable()->constrained('users')->nullOnDelete();
        });
    }
};
