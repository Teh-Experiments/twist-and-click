<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Who can't come to a class date or is away, the classes they can make up, and who comes instead: open spots and visitors. */
return new class extends Migration
{
    public function up(): void
    {
        // A notice given before the deadline (settings.absence_notice_hours before
        // the class) earns a recovery; a later one is kept, marked late.
        Schema::create('absences', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('class_session_id')->constrained()->cascadeOnDelete();
            $table->dateTime('noticed_at');
            $table->boolean('late')->default(false);
            // The manager or teacher who wrote it down, after a phone call say; null when the student did.
            $table->foreignId('recorded_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->unique(['user_id', 'class_session_id']);
            $table->index(['class_session_id', 'late']);
        });

        // The recoveries a manager marked as used. What a student has left is what they earned, minus these and the ones that expired.
        Schema::create('recovery_uses', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->date('used_on');
            $table->string('note', 200)->nullable();
            $table->foreignId('recorded_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->index(['user_id', 'used_on']);
        });

        // Students away for a while, for an injury or a long trip.
        Schema::create('student_pauses', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->date('starts_on');
            // Null while nobody knows when they come back.
            $table->date('ends_on')->nullable();
            $table->string('reason', 200)->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->index(['user_id', 'starts_on']);
        });

        // Open spots taken: a student from another class in the missing role of a
        // date. Giving it back sets released_at, and taking it again clears it.
        Schema::create('spot_claims', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('class_session_id')->constrained()->cascadeOnDelete();
            $table->string('role', 10);
            $table->dateTime('claimed_at');
            // The manager who filled the place by hand; null when the student took it.
            $table->foreignId('added_by')->nullable()->constrained('users')->nullOnDelete();
            $table->dateTime('released_at')->nullable();
            $table->foreignId('released_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
            $table->unique(['user_id', 'class_session_id']);
            $table->index(['class_session_id', 'released_at']);
        });

        // The classes whose open spots a student wants to hear about.
        Schema::create('spot_alerts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('dance_class_id')->constrained()->cascadeOnDelete();
            $table->timestamps();
            $table->unique(['user_id', 'dance_class_id']);
            $table->index('dance_class_id');
        });

        // Those already told, so nobody hears twice about the same date.
        Schema::create('spot_alert_sends', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('class_session_id')->constrained()->cascadeOnDelete();
            $table->dateTime('sent_at');
            $table->unique(['user_id', 'class_session_id']);
            $table->index('class_session_id');
        });

        // People without an account who come to one date only, such as a dancer visiting from another city.
        Schema::create('session_visitors', function (Blueprint $table) {
            $table->id();
            $table->foreignId('class_session_id')->constrained()->cascadeOnDelete();
            $table->string('name', 120);
            // Null in classes without partner roles.
            $table->string('role', 10)->nullable();
            $table->string('note', 200)->nullable();
            // What they pay for it; null is the class's price for a single class (visit_prices).
            $table->decimal('price', 12, 2)->nullable();
            // The manager or teacher who wrote them down.
            $table->foreignId('added_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });
    }
};
