<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * What each person was told in the last month, by notification or email, to
 * read it again in the app: a notification is gone once it is dismissed.
 */
return new class extends Migration
{
    public function up(): void
    {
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
            // The notification and the email that carry it, while they can still be taken back.
            $table->unsignedBigInteger('push_message_id')->nullable()->index();
            $table->unsignedBigInteger('outbox_message_id')->nullable();
            // News that may change again waits a few minutes, here too.
            $table->timestamp('available_at')->useCurrent();
            $table->timestamps();
            $table->index(['user_id', 'available_at']);
        });

        Schema::table('users', function (Blueprint $table) {
            // When they last opened the list: newer ones get a dot.
            $table->timestamp('notices_seen_at')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('users', fn (Blueprint $table) => $table->dropColumn('notices_seen_at'));
        Schema::dropIfExists('notices');
    }
};
