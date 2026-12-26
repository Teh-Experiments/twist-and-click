<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * settings.recovery_days: how many days after the missed class a recovery
 * can still be used. After that it is lost. Empty means recoveries never
 * expire (the default).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('settings', function (Blueprint $table) {
            $table->unsignedSmallInteger('recovery_days')->nullable()->after('max_absences_per_term');
        });
    }

    public function down(): void
    {
        Schema::table('settings', function (Blueprint $table) {
            $table->dropColumn('recovery_days');
        });
    }
};
