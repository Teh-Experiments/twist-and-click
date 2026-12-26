<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Enrolments run between two dates inside their term, so a student who joins
 * or leaves mid-term, or changes role, only counts in the classes they were
 * really in. Empty means "from the start of the term" and "until its end".
 *
 * A student can now have more than one enrolment in the same class and term
 * (for example a leader until March, then a follower), as long as their
 * dates do not overlap, so the unique index goes. The plain index on user_id
 * is added first: MySQL needs an index for the user_id foreign key.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('enrolments', function (Blueprint $table) {
            $table->date('starts_on')->nullable()->after('role');
            $table->date('ends_on')->nullable()->after('starts_on');
            $table->index('user_id');
        });

        Schema::table('enrolments', function (Blueprint $table) {
            $table->dropUnique(['user_id', 'dance_class_id', 'term_id']);
        });
    }

    public function down(): void
    {
        Schema::table('enrolments', function (Blueprint $table) {
            $table->unique(['user_id', 'dance_class_id', 'term_id']);
        });

        Schema::table('enrolments', function (Blueprint $table) {
            $table->dropIndex(['user_id']);
            $table->dropColumn(['starts_on', 'ends_on']);
        });
    }
};
