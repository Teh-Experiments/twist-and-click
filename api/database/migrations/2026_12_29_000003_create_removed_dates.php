<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Dates to come that a change of a term or a class took away, with what a
 * mistake put right must bring back: that it was cancelled, and who had said
 * they can't come or can't teach it (App\Support\Schedule\RemovedDates).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('removed_dates', function (Blueprint $table) {
            $table->id();
            $table->foreignId('dance_class_id')->constrained()->cascadeOnDelete();
            $table->date('date');
            // By hand, not by a holiday: that depends on the holidays there are.
            $table->boolean('cancelled')->default(false);
            $table->timestamps();
            $table->unique(['dance_class_id', 'date']);
        });
        Schema::create('removed_date_notices', function (Blueprint $table) {
            $table->id();
            $table->foreignId('removed_date_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            // A teacher's (teacher_absences) or a student's (absences), with what those have.
            $table->boolean('teaches');
            $table->string('note', 500)->nullable();
            $table->dateTime('handled_at')->nullable();
            $table->dateTime('noticed_at')->nullable();
            $table->boolean('late')->default(false);
            $table->foreignId('recorded_by')->nullable()->constrained('users')->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('removed_date_notices');
        Schema::dropIfExists('removed_dates');
    }
};
