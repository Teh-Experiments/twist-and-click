<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * - recovery_uses: a student (or a manager for them) marks a recovery as
 *   used. Available recoveries are the ones earned minus these. Nothing is
 *   scheduled: booking a recovery class is outside version 1.
 * - settings.max_absences_per_term: how many absences a student can report
 *   per term across all their classes. Empty means no limit (the default).
 * - users.calendar_token: the secret in a student's private calendar link.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('recovery_uses', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->date('used_on');
            $table->string('note', 200)->nullable();
            $table->foreignId('recorded_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->index(['user_id', 'used_on']);
        });

        Schema::table('settings', function (Blueprint $table) {
            $table->unsignedTinyInteger('max_absences_per_term')->nullable()->after('open_spots_enabled');
        });

        Schema::table('users', function (Blueprint $table) {
            $table->string('calendar_token', 64)->nullable()->unique()->after('invited_at');
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropUnique(['calendar_token']);
            $table->dropColumn('calendar_token');
        });
        Schema::table('settings', function (Blueprint $table) {
            $table->dropColumn('max_absences_per_term');
        });
        Schema::dropIfExists('recovery_uses');
    }
};
