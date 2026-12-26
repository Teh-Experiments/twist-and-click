<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Two-step login with an authenticator app (App\Support\TwoFactor). */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            // Encrypted with APP_KEY; set when the user starts turning it on.
            $table->text('two_factor_secret')->nullable();
            // Encrypted list of one-time codes for a lost phone.
            $table->text('two_factor_recovery_codes')->nullable();
            // Null until the first code from the app proves it was set up.
            $table->timestamp('two_factor_confirmed_at')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn(['two_factor_secret', 'two_factor_recovery_codes', 'two_factor_confirmed_at']);
        });
    }
};
