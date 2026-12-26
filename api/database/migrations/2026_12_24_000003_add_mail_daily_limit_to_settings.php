<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** The most emails in any 24 hours, for providers that count by day (Gmail, Hostinger...). Null: no daily limit. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('settings', function (Blueprint $table) {
            $table->unsignedInteger('mail_daily_limit')->nullable()->after('mail_hourly_limit');
        });
    }

    public function down(): void
    {
        Schema::table('settings', function (Blueprint $table) {
            $table->dropColumn('mail_daily_limit');
        });
    }
};
