<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * When a browser's service said that a device is not at its address any more.
 * Kept a while, so the browser can tell that from being taken off on purpose
 * and turn itself on again.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('push_devices', function (Blueprint $table) {
            $table->timestamp('gone_at')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('push_devices', function (Blueprint $table) {
            $table->dropColumn('gone_at');
        });
    }
};
