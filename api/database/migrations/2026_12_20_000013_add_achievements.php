<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Achievements: the badges students earn by dancing (worked out from their
 * history and kept for good), the school's own badges that managers hand
 * out, the school's switches and each student's own choices.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('achievements', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            // A badge of App\Support\Achievements\Catalogue.
            $table->string('badge', 30);
            // The step reached (10 classes, 4 weeks...); for badges earned again and again, which time it is.
            $table->unsignedSmallInteger('step');
            $table->dateTime('earned_at');
            // Empty until the student has been shown it.
            $table->dateTime('seen_at')->nullable();
            $table->timestamps();
            $table->unique(['user_id', 'badge', 'step']);
        });

        Schema::create('school_badges', function (Blueprint $table) {
            $table->id();
            $table->string('name', 60);
            $table->string('description', 200)->nullable();
            $table->string('icon', 30);
            $table->string('tone', 20);
            $table->timestamps();
        });

        Schema::create('school_badge_awards', function (Blueprint $table) {
            $table->id();
            $table->foreignId('school_badge_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('note', 200)->nullable();
            $table->foreignId('awarded_by')->nullable()->constrained('users')->nullOnDelete();
            $table->dateTime('awarded_at');
            $table->dateTime('seen_at')->nullable();
            $table->timestamps();
        });

        Schema::table('settings', function (Blueprint $table) {
            $table->boolean('achievements_enabled')->default(true);
            // Families of badges the school switched off, as a list of their keys.
            $table->json('achievement_families_off')->nullable();
        });

        Schema::table('users', function (Blueprint $table) {
            // The student's own choice not to see achievements.
            $table->boolean('hide_achievements')->default(false);
            // Up to five badges they show first on their profile.
            $table->json('pinned_badges')->nullable();
            $table->dateTime('achievements_checked_at')->nullable();
            // Weeks in a row they were on when last checked, for the managers' figures.
            $table->unsignedSmallInteger('weeks_in_a_row')->default(0);
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn(['hide_achievements', 'pinned_badges', 'achievements_checked_at', 'weeks_in_a_row']);
        });
        Schema::table('settings', function (Blueprint $table) {
            $table->dropColumn(['achievements_enabled', 'achievement_families_off']);
        });
        Schema::dropIfExists('school_badge_awards');
        Schema::dropIfExists('school_badges');
        Schema::dropIfExists('achievements');
    }
};
