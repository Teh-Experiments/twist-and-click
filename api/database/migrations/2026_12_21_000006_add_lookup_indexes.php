<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Indexes for the lookups that grow with a school's history: a term's dates
 * that went ahead and have started (statistics), every date that has started
 * (attendance figures), badges earned lately and students due a badge check.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('class_sessions', function (Blueprint $table) {
            // Not led by term_id: MySQL would take it over as the foreign key's
            // index and then refuse to drop it on rollback.
            $table->index(['status', 'term_id', 'starts_at']);
            $table->index('starts_at');
        });
        Schema::table('achievements', function (Blueprint $table) {
            $table->index('earned_at');
        });
        Schema::table('users', function (Blueprint $table) {
            $table->index('achievements_checked_at');
        });
    }

    public function down(): void
    {
        Schema::table('class_sessions', function (Blueprint $table) {
            $table->dropIndex(['status', 'term_id', 'starts_at']);
            $table->dropIndex(['starts_at']);
        });
        Schema::table('achievements', function (Blueprint $table) {
            $table->dropIndex(['earned_at']);
        });
        Schema::table('users', function (Blueprint $table) {
            $table->dropIndex(['achievements_checked_at']);
        });
    }
};
