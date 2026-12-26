<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Calendar links: users.calendar_token now holds the SHA-256 of the secret
 * in the link (looked up by hash), and users.calendar_secret the secret
 * itself, encrypted with APP_KEY, so the student can see their link again.
 * A copy of the database alone no longer opens anyone's calendar.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->text('calendar_secret')->nullable()->after('calendar_token');
        });
        DB::table('users')->whereNotNull('calendar_token')->orderBy('id')->each(function (object $user) {
            DB::table('users')->where('id', $user->id)->update([
                'calendar_token' => hash('sha256', $user->calendar_token),
                'calendar_secret' => Crypt::encryptString($user->calendar_token),
            ]);
        });
    }

    public function down(): void
    {
        // The hashes cannot be turned back into links: students make new ones.
        DB::table('users')->update(['calendar_token' => null]);
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn('calendar_secret');
        });
    }
};
