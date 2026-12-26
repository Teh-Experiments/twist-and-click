<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * settings.mail_tested_at: when a test email last went out with the saved
 * account. Settings > System > Health shows whether email was tested; saving
 * another account clears it.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('settings', function (Blueprint $table) {
            $table->timestamp('mail_tested_at')->nullable()->after('mail_hourly_limit');
        });
    }

    public function down(): void
    {
        Schema::table('settings', function (Blueprint $table) {
            $table->dropColumn('mail_tested_at');
        });
    }
};
