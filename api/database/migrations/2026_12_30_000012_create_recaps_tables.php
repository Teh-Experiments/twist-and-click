<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** The recaps of class dates: a video, notes or both. */
return new class extends Migration
{
    public function up(): void
    {
        // A short video of a class date, notes on what it covered, or both. The video
        // is a file in a private folder (config dance.recap_path). A teacher or manager
        // adds it once the date has ended, where the school has recaps on.
        Schema::create('session_recaps', function (Blueprint $table) {
            $table->id();
            // Usually one per date; a replacement stands beside the old one while it uploads.
            $table->foreignId('class_session_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            // App\Models\SessionRecap: "uploading" until the whole file is in and checked, then "ready".
            $table->string('state', 12)->default('uploading');
            // Name of the file in the recaps folder: random, never the name it had on the phone. Null: only notes.
            $table->string('file', 64)->nullable();
            $table->unsignedBigInteger('size');
            $table->unsignedBigInteger('received')->default(0);
            $table->unsignedSmallInteger('duration_seconds')->nullable();
            $table->text('note')->nullable();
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
    }
};
