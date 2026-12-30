<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * News on its way to people, by email or as a notification on their devices,
 * and what they were told.
 *
 * available_at has a default because MariaDB before 10.10 otherwise sets a
 * table's first timestamp to the current time whenever the row changes.
 */
return new class extends Migration
{
    public function up(): void
    {
        // Emails to many people wait here, and leave in small batches under the school's hourly and daily limits.
        Schema::create('outbox_messages', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->string('kind', 40);
            $table->string('subject');
            // The email itself, encrypted: an invitation carries its link (App\Support\Mail\SealedMessage).
            // Empty once it has left or is too late.
            $table->longText('payload');
            // waiting, sent, failed or expired.
            $table->string('status', 10)->default('waiting');
            $table->unsignedTinyInteger('attempts')->default(0);
            $table->text('last_error')->nullable();
            $table->timestamp('available_at')->useCurrent();
            // After this it is pointless (the class has started): it is not sent.
            $table->timestamp('expires_at')->nullable();
            $table->timestamp('sent_at')->nullable();
            $table->timestamps();
            $table->index(['status', 'available_at']);
            $table->index('sent_at');
        });

        // The browsers where each person turned notifications on.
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
            // The service said it is not there any more. Kept a while, so the browser can
            // tell that from being taken off on purpose and turn itself on again.
            $table->timestamp('gone_at')->nullable();
            $table->timestamps();
        });

        // Notifications waiting to be sent: the row goes once they are.
        Schema::create('push_messages', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('kind', 40);
            // The email it stands for, encrypted as in the outbox: it leaves as an email when no device can be reached.
            $table->longText('payload');
            // They get the email as well, so there is none to send instead.
            $table->boolean('emailed')->default(false);
            $table->unsignedTinyInteger('attempts')->default(0);
            $table->timestamp('available_at')->useCurrent()->index();
            $table->timestamp('expires_at')->nullable();
            $table->timestamps();
        });

        // What each person was told in the last month, to read it again in the app:
        // a notification is gone once it is dismissed.
        Schema::create('notices', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            // The kind of news they choose for (App\Enums\NoticeGroup).
            $table->string('group', 20);
            $table->string('title', 255);
            $table->text('body');
            // A list of classes, and what the school or a teacher wrote.
            $table->json('lines')->nullable();
            $table->text('note')->nullable();
            // The page of the app it is about.
            $table->string('path', 255);
            // The notification and the email that carry it, or carried it: that says they
            // were told, so no foreign key empties them once those rows are deleted.
            $table->unsignedBigInteger('push_message_id')->nullable()->index();
            $table->unsignedBigInteger('outbox_message_id')->nullable();
            // News that may change again waits a few minutes, here too.
            $table->timestamp('available_at')->useCurrent();
            $table->timestamps();
            $table->index(['user_id', 'available_at']);
        });
    }
};
