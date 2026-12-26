<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * The email outbox: emails to many people (cancellations, open spots,
 * invitations) wait here and the scheduled task sends them in small
 * batches, under the school's hourly limit (settings.mail_hourly_limit).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('outbox_messages', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->string('kind', 40);
            $table->string('subject');
            // The email itself, serialized; models are stored by their id.
            $table->longText('payload');
            // waiting, sent, failed or expired.
            $table->string('status', 10)->default('waiting');
            $table->unsignedTinyInteger('attempts')->default(0);
            $table->text('last_error')->nullable();
            $table->timestamp('available_at');
            // After this it is pointless (the class has started): it is not sent.
            $table->timestamp('expires_at')->nullable();
            $table->timestamp('sent_at')->nullable();
            $table->timestamps();
            $table->index(['status', 'available_at']);
            $table->index('sent_at');
        });

        Schema::table('settings', function (Blueprint $table) {
            $table->unsignedSmallInteger('mail_hourly_limit')->default(100)->after('mail_from_name');
        });
    }

    public function down(): void
    {
        Schema::table('settings', function (Blueprint $table) {
            $table->dropColumn('mail_hourly_limit');
        });
        Schema::dropIfExists('outbox_messages');
    }
};
