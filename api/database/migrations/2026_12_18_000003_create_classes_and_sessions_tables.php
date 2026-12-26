<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Weekly classes (the recurring slot) and their dated sessions.
 */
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
            // Local wall-clock time in the school's time zone, "HH:MM".
            $table->string('starts_at', 5);
            $table->unsignedSmallInteger('duration_minutes');
            $table->string('teacher_name', 120)->nullable();
            $table->boolean('open_spots_blocked')->default(false);
            $table->boolean('active')->default(true);
            $table->timestamps();
            $table->index(['room_id', 'weekday']);
        });

        Schema::create('class_sessions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('dance_class_id')->constrained()->cascadeOnDelete();
            $table->foreignId('term_id')->constrained()->cascadeOnDelete();
            // Local date in the school's time zone, used for holidays and calendars.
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
            $table->timestamps();
            $table->unique(['dance_class_id', 'date']);
            $table->index(['date', 'status']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('class_sessions');
        Schema::dropIfExists('dance_classes');
    }
};
