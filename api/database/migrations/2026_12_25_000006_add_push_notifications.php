<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Notifications on phones and computers (App\Support\Push): the devices where
 * each person turned them on, the ones waiting to be sent, how each person
 * wants to hear about each kind of news, and the school's own pair of keys.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('push_devices', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            // Where the browser's own service takes notifications for this device, and its fingerprint to find it by.
            $table->text('endpoint');
            $table->char('endpoint_hash', 64)->unique();
            // What each notification is encrypted with, so that only this device can read it.
            $table->string('public_key', 100);
            $table->string('auth_token', 40);
            $table->string('name', 80);
            $table->timestamps();
        });

        Schema::create('push_messages', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('kind', 40);
            // The email it stands for, sealed as in the outbox: it leaves as an email when no device can be reached.
            $table->longText('payload');
            // They get the email as well, so there is none to send instead.
            $table->boolean('emailed')->default(false);
            $table->unsignedTinyInteger('attempts')->default(0);
            $table->timestamp('available_at')->index();
            $table->timestamp('expires_at')->nullable();
            $table->timestamps();
        });

        Schema::table('users', function (Blueprint $table) {
            // By kind of news, {"push": bool, "email": bool}. What is not there is as the app starts it.
            $table->json('notice_choices')->nullable();
        });

        Schema::table('settings', function (Blueprint $table) {
            $table->boolean('push_enabled')->default(true);
            $table->string('push_public_key', 100)->nullable();
            $table->text('push_private_key')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('settings', fn (Blueprint $table) => $table->dropColumn(['push_enabled', 'push_public_key', 'push_private_key']));
        Schema::table('users', fn (Blueprint $table) => $table->dropColumn('notice_choices'));
        Schema::dropIfExists('push_messages');
        Schema::dropIfExists('push_devices');
    }
};
