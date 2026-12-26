<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * A weekly class can start on a later date, and can change its day, time or
 * room from a date to come. The change waits in its own row until that date;
 * the class's dates after it already follow it. Dates before a change of
 * room keep the room they had.
 */
return new class extends Migration
{
    public function up(): void
    {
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

        Schema::table('dance_classes', function (Blueprint $table) {
            // Empty: since the class was added.
            $table->date('starts_on')->nullable();
        });

        Schema::table('class_sessions', function (Blueprint $table) {
            // Only when it is not the class's room now. No foreign key: SQLite would rebuild the table to add one.
            $table->unsignedBigInteger('room_id')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('class_sessions', fn (Blueprint $table) => $table->dropColumn('room_id'));
        Schema::table('dance_classes', fn (Blueprint $table) => $table->dropColumn('starts_on'));
        Schema::dropIfExists('class_schedule_changes');
    }
};
