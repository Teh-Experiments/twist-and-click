<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * The school's look, set in Settings > Appearance: an accent colour (#rrggbb)
 * and a logo. The logo is kept in the database as a small data URL, so it
 * needs no writable upload folder on the school's hosting.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('settings', function (Blueprint $table) {
            $table->string('accent_color', 7)->nullable();
            $table->mediumText('logo')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('settings', function (Blueprint $table) {
            $table->dropColumn(['accent_color', 'logo']);
        });
    }
};
