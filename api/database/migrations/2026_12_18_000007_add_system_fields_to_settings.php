<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * demo_data remembers what the optional demo school created, so a manager can
 * remove it later without touching anything the school added itself.
 *
 * The mail_ columns let a manager set up the school's email account from
 * Settings instead of editing api/.env. The password is stored encrypted.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('settings', function (Blueprint $table) {
            $table->json('demo_data')->nullable()->after('open_spots_enabled');
            $table->string('mail_host')->nullable();
            $table->unsignedSmallInteger('mail_port')->nullable();
            $table->string('mail_username')->nullable();
            $table->text('mail_password')->nullable();
            $table->string('mail_from_address')->nullable();
            $table->string('mail_from_name')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('settings', function (Blueprint $table) {
            $table->dropColumn([
                'demo_data', 'mail_host', 'mail_port', 'mail_username', 'mail_password',
                'mail_from_address', 'mail_from_name',
            ]);
        });
    }
};
