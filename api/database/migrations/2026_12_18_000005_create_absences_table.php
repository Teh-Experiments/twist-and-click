<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Absence notices. A notice given before the session's deadline (its start
 * minus the school's notice hours) is "in time" and earns a recovery; a later
 * one is kept for the roster but marked late.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('settings', function (Blueprint $table) {
            $table->unsignedTinyInteger('absence_notice_hours')->default(4)->after('locale');
        });

        Schema::create('absences', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('class_session_id')->constrained()->cascadeOnDelete();
            $table->dateTime('noticed_at');
            $table->boolean('late')->default(false);
            // Who wrote it down: the student, or a manager (for example after a phone call).
            $table->foreignId('recorded_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->unique(['user_id', 'class_session_id']);
            $table->index(['class_session_id', 'late']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('absences');
        Schema::table('settings', function (Blueprint $table) {
            $table->dropColumn('absence_notice_hours');
        });
    }
};
