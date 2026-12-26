<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * One date of a weekly class can have its own time, length or room. Each is
 * empty when the date follows its class; starts_at, ends_at and room_id
 * always hold what really happens.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('class_sessions', function (Blueprint $table) {
            // Local time at the school, as in dance_classes.
            $table->string('own_starts_at', 5)->nullable();
            $table->unsignedSmallInteger('own_duration_minutes')->nullable();
            // No foreign key: SQLite would rebuild the table to add one.
            $table->unsignedBigInteger('own_room_id')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('class_sessions', fn (Blueprint $table) => $table->dropColumn(['own_starts_at', 'own_duration_minutes', 'own_room_id']));
    }
};
