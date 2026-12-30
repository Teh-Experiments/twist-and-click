<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Who is in each class and term, with whom, who waits for a place, and who goes on in the next term. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('enrolments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('dance_class_id')->constrained()->cascadeOnDelete();
            $table->foreignId('term_id')->constrained()->cascadeOnDelete();
            // leader, follower or both (App\Enums\DanceRole). Null in individual disciplines.
            $table->string('role', 20)->nullable();
            // Inside the term, for who joins or leaves half way or changes role; null is
            // the term's own start and end. A student can have several in the same class
            // and term (a leader until March, then a follower) if their dates don't overlap.
            $table->date('starts_on')->nullable();
            $table->date('ends_on')->nullable();
            // Which of the term's prices they pay; null for its usual one (terms.price_unit).
            $table->string('price_unit', 10)->nullable();
            // Given from a waiting list: it doesn't say that they go on with their other classes in this term.
            $table->boolean('from_waitlist')->default(false);
            $table->timestamps();
            $table->index('user_id');
            $table->index(['dance_class_id', 'term_id']);
        });

        // The most students a weekly class takes in one term, when it is not its room's capacity.
        Schema::create('class_limits', function (Blueprint $table) {
            $table->id();
            $table->foreignId('term_id')->constrained()->cascadeOnDelete();
            $table->foreignId('dance_class_id')->constrained()->cascadeOnDelete();
            $table->unsignedSmallInteger('max_students');
            $table->timestamps();
            $table->unique(['term_id', 'dance_class_id']);
        });

        // Students waiting for a place in a weekly class: this term or the next, whichever has one first.
        Schema::create('waitlist_entries', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('dance_class_id')->constrained()->cascadeOnDelete();
            // Null in classes without roles.
            $table->string('role', 10)->nullable();
            // The class had no place left. Otherwise the school had them wait for another reason: too many of their role.
            $table->boolean('when_full')->default(true);
            $table->boolean('by_school')->default(false);
            $table->timestamps();
            $table->unique(['user_id', 'dance_class_id']);
        });

        // Two students who dance together in one class for one term, so each can have
        // another partner in another class, or none.
        Schema::create('class_couples', function (Blueprint $table) {
            $table->id();
            $table->foreignId('dance_class_id')->constrained()->cascadeOnDelete();
            $table->foreignId('term_id')->constrained()->cascadeOnDelete();
            // The lower id first, so a couple is never kept in both orders.
            $table->foreignId('first_user_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('second_user_id')->constrained('users')->cascadeOnDelete();
            // Null: the whole term.
            $table->date('starts_on')->nullable();
            $table->date('ends_on')->nullable();
            // Separated by a manager: not linked again when one of them comes back to the class.
            $table->boolean('unlinked')->default(false);
            $table->timestamps();
            $table->index(['dance_class_id', 'term_id']);
        });

        // A student asks to be linked with someone, who accepts, and then a manager approves.
        Schema::create('partner_requests', function (Blueprint $table) {
            $table->id();
            // Who asks, for which class and term.
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('dance_class_id')->constrained()->cascadeOnDelete();
            $table->foreignId('term_id')->constrained()->cascadeOnDelete();
            // The address they typed: whether it is a student is not told to them.
            $table->string('partner_email');
            // Set once that person answers, or changes their address: until then the email says who.
            $table->foreignId('partner_id')->nullable()->constrained('users')->cascadeOnDelete();
            // pending, accepted, declined (by the partner) or rejected (by the school): App\Enums\PartnerRequestStatus.
            $table->string('status', 20)->default('pending');
            // A refusal its student has cleared: kept so the same person is not asked again.
            $table->boolean('dismissed')->default(false);
            $table->timestamps();
            $table->index(['partner_email', 'status']);
            $table->index(['dance_class_id', 'term_id']);
        });

        // Whether each student goes on in the next term, as managers mark it, and when they were last reminded.
        Schema::create('renewal_answers', function (Blueprint $table) {
            $table->id();
            // The term that ends, not the new one: that may not exist yet.
            $table->foreignId('term_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            // Null: no answer yet.
            $table->boolean('going_on')->nullable();
            $table->dateTime('reminded_at')->nullable();
            $table->timestamps();
            $table->unique(['term_id', 'user_id']);
        });
    }
};
