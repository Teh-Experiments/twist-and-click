<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Keeping students dancing: pauses for an injury or a long trip, each
 * student's own goal for a term, the school's shared challenges, and when a
 * manager last reached out to a student who was drifting away.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('student_pauses', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->date('starts_on');
            // Empty while nobody knows when they come back.
            $table->date('ends_on')->nullable();
            $table->string('reason', 200)->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->index(['user_id', 'starts_on']);
        });

        Schema::create('student_goals', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('term_id')->constrained()->cascadeOnDelete();
            // Classes they want to dance in the term.
            $table->unsignedSmallInteger('classes');
            $table->timestamps();
            $table->unique(['user_id', 'term_id']);
        });

        Schema::create('challenges', function (Blueprint $table) {
            $table->id();
            $table->string('title', 80);
            // Classes danced together.
            $table->unsignedInteger('target');
            $table->date('starts_on');
            $table->date('ends_on');
            // Empty for the whole school.
            $table->foreignId('dance_class_id')->nullable()->constrained()->cascadeOnDelete();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });

        Schema::table('users', function (Blueprint $table) {
            // A manager got in touch: the student leaves the "drifting away" list for a while.
            $table->dateTime('reached_out_at')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn('reached_out_at');
        });
        Schema::dropIfExists('challenges');
        Schema::dropIfExists('student_goals');
        Schema::dropIfExists('student_pauses');
    }
};
