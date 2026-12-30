<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Everyone with an account (students, teachers and managers), and what logging in needs. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('users', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('email')->unique();
            $table->string('phone', 40)->nullable();
            $table->string('password');
            // 'student', 'teacher' or 'manager' (App\Enums\Role).
            $table->string('role', 20)->default('student')->index();
            $table->boolean('active')->default(true);
            // 'all' or 'assigned' (App\Enums\TeacherScope): the classes a teacher sees. Null for other roles.
            $table->string('teacher_scope', 20)->nullable();
            // The language they chose, such as 'es'. Null: they never did.
            $table->string('locale', 5)->nullable();
            // The language the app showed them last, for the emails of those who never chose one.
            $table->string('shown_locale', 5)->nullable();
            $table->rememberToken();

            // When an invitation was last sent; cleared once they set a password.
            $table->timestamp('invited_at')->nullable();
            // A manager got in touch: the student leaves the "drifting away" list for a while.
            $table->dateTime('reached_out_at')->nullable();
            // Their data was deleted for good: the account stays, without a name, email or
            // phone, so the school's figures still add up (App\Support\Privacy\ErasePerson).
            $table->dateTime('erased_at')->nullable();

            // Two-step login with an authenticator app. The secret is encrypted with APP_KEY, and set when they start turning it on.
            $table->text('two_factor_secret')->nullable();
            // Encrypted list of one-time codes for a lost phone.
            $table->text('two_factor_recovery_codes')->nullable();
            // Null until the first code from the app proves it was set up.
            $table->timestamp('two_factor_confirmed_at')->nullable();

            // Their private calendar link: the SHA-256 of its secret, to look it up by, and
            // the secret itself, encrypted with APP_KEY, to show them the link again. A copy
            // of the database alone opens nobody's calendar.
            $table->string('calendar_token', 64)->nullable()->unique();
            $table->text('calendar_secret')->nullable();
            // Whether the school's events go in that calendar too.
            $table->boolean('calendar_events')->default(true);

            // By kind of news, {"push": bool, "email": bool}. What is not there is as the app starts it.
            $table->json('notice_choices')->nullable();
            // When they last opened Notices, Events and Recaps: newer ones get a dot.
            $table->timestamp('notices_seen_at')->nullable();
            $table->dateTime('events_seen_at')->nullable();
            $table->dateTime('recaps_seen_at')->nullable();

            // The student's own choice not to see achievements.
            $table->boolean('hide_achievements')->default(false);
            // Up to five badges they show first on their profile.
            $table->json('pinned_badges')->nullable();
            $table->dateTime('achievements_checked_at')->nullable()->index();
            // Weeks in a row they were on when last checked, for the managers' figures.
            $table->unsignedSmallInteger('weeks_in_a_row')->default(0);
            $table->timestamps();
        });

        Schema::create('invitation_tokens', function (Blueprint $table) {
            $table->string('email')->primary();
            $table->string('token');
            $table->timestamp('created_at')->nullable();
        });

        Schema::create('password_reset_tokens', function (Blueprint $table) {
            $table->string('email')->primary();
            $table->string('token');
            $table->timestamp('created_at')->nullable();
        });

        Schema::create('sessions', function (Blueprint $table) {
            $table->string('id')->primary();
            $table->foreignId('user_id')->nullable()->index();
            $table->string('ip_address', 45)->nullable();
            $table->text('user_agent')->nullable();
            $table->longText('payload');
            $table->integer('last_activity')->index();
        });
    }
};
