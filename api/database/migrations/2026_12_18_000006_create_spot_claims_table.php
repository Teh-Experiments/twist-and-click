<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Open spots: a student from another class filling the missing role of an
 * unbalanced partnered session. One row per student and session; releasing
 * the spot sets released_at, and taking it again clears it.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('settings', function (Blueprint $table) {
            $table->boolean('open_spots_enabled')->default(true)->after('absence_notice_hours');
        });

        Schema::create('spot_claims', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('class_session_id')->constrained()->cascadeOnDelete();
            $table->string('role', 10);
            $table->dateTime('claimed_at');
            $table->dateTime('released_at')->nullable();
            $table->foreignId('released_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->unique(['user_id', 'class_session_id']);
            $table->index(['class_session_id', 'released_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('spot_claims');
        Schema::table('settings', function (Blueprint $table) {
            $table->dropColumn('open_spots_enabled');
        });
    }
};
