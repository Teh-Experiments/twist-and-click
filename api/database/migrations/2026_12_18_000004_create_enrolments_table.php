<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Students in classes, per term, and the invitation tokens for new students.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('phone', 40)->nullable()->after('email');
            // Set when an invitation is sent; cleared once the student sets a password.
            $table->timestamp('invited_at')->nullable()->after('locale');
        });

        Schema::create('invitation_tokens', function (Blueprint $table) {
            $table->string('email')->primary();
            $table->string('token');
            $table->timestamp('created_at')->nullable();
        });

        Schema::create('enrolments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('dance_class_id')->constrained()->cascadeOnDelete();
            $table->foreignId('term_id')->constrained()->cascadeOnDelete();
            // leader, follower or both (App\Enums\DanceRole). Null in individual disciplines.
            $table->string('role', 20)->nullable();
            $table->timestamps();
            $table->unique(['user_id', 'dance_class_id', 'term_id']);
            $table->index(['dance_class_id', 'term_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('enrolments');
        Schema::dropIfExists('invitation_tokens');
        Schema::table('users', fn (Blueprint $table) => $table->dropColumn(['phone', 'invited_at']));
    }
};
