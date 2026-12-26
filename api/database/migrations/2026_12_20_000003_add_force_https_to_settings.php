<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * settings.force_https: the "Force HTTPS" switch in Settings > System. The
 * app writes the redirect into the .htaccess and puts it back after updates.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('settings', function (Blueprint $table) {
            $table->boolean('force_https')->default(false)->after('mail_hourly_limit');
        });
    }

    public function down(): void
    {
        Schema::table('settings', function (Blueprint $table) {
            $table->dropColumn('force_https');
        });
    }
};
