<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Class recap videos: a short video a teacher or manager adds to a class
 * date once it has ended. The video is a file in a private folder (config
 * dance.recap_path); here is what it belongs to and how much of it has
 * arrived. Off until the school turns recaps on.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('session_recaps', function (Blueprint $table) {
            $table->id();
            // Usually one per date; a replacement stands beside the old one while it uploads.
            $table->foreignId('class_session_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            // App\Models\SessionRecap: "uploading" until the whole file is in and checked, then "ready".
            $table->string('state', 12)->default('uploading');
            // Name of the file in the recaps folder: random, never the name it had on the phone.
            $table->string('file', 64);
            $table->unsignedBigInteger('size');
            $table->unsignedBigInteger('received')->default(0);
            $table->unsignedSmallInteger('duration_seconds')->nullable();
            $table->string('note', 300)->nullable();
            $table->dateTime('published_at')->nullable();
            $table->timestamps();
            $table->index(['state', 'published_at']);
        });

        Schema::create('recap_posters', function (Blueprint $table) {
            $table->id();
            $table->foreignId('session_recap_id')->unique()->constrained()->cascadeOnDelete();
            // A still from the video as a small data URL, made by the browser; apart so lists stay light.
            $table->mediumText('image');
            $table->string('fingerprint', 10);
            $table->timestamps();
        });

        Schema::table('settings', function (Blueprint $table) {
            $table->boolean('recaps_enabled')->default(false);
            $table->unsignedSmallInteger('recap_days')->default(60);
            $table->unsignedInteger('recap_space_mb')->default(5120);
        });

        Schema::table('users', function (Blueprint $table) {
            // The student last opened Recaps: newer ones put a dot on the menu.
            $table->dateTime('recaps_seen_at')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('users', fn (Blueprint $table) => $table->dropColumn('recaps_seen_at'));
        Schema::table('settings', fn (Blueprint $table) => $table->dropColumn(['recaps_enabled', 'recap_days', 'recap_space_mb']));
        Schema::dropIfExists('recap_posters');
        Schema::dropIfExists('session_recaps');
    }
};
