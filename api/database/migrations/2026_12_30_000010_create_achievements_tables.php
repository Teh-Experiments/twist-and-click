<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** What keeps students dancing: badges, their own goals and the school's shared challenges. */
return new class extends Migration
{
    public function up(): void
    {
        // The badges students earn by dancing, worked out from their history and kept for good.
        Schema::create('achievements', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            // A badge of App\Support\Achievements\Catalogue.
            $table->string('badge', 30);
            // The step reached (10 classes, 4 weeks...); for badges earned again and again, which time it is.
            $table->unsignedSmallInteger('step');
            $table->dateTime('earned_at')->index();
            // Null until the student has been shown it.
            $table->dateTime('seen_at')->nullable();
            $table->timestamps();
            $table->unique(['user_id', 'badge', 'step']);
        });

        // The school's own, which managers give by hand.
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
            // Null for the whole school.
            $table->foreignId('dance_class_id')->nullable()->constrained()->cascadeOnDelete();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });
    }
};
