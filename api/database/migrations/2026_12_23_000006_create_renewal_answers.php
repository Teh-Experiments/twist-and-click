<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Whether each student of a term goes on in the next one, as managers mark it, and when they were last reminded. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('renewal_answers', function (Blueprint $table) {
            $table->id();
            // The term that ends, not the new one: that may not exist yet.
            $table->foreignId('term_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            // Empty: no answer yet.
            $table->boolean('going_on')->nullable();
            $table->dateTime('reminded_at')->nullable();
            $table->timestamps();
            $table->unique(['term_id', 'user_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('renewal_answers');
    }
};
