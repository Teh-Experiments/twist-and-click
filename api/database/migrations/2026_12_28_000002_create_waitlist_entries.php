<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Students waiting for a place in a weekly class: this term or the next, whichever has one first. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('waitlist_entries', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('dance_class_id')->constrained()->cascadeOnDelete();
            // Empty in classes without roles.
            $table->string('role', 10)->nullable();
            // The class had no place left. Otherwise the school had them wait for another reason: too many of their role.
            $table->boolean('when_full')->default(true);
            $table->boolean('by_school')->default(false);
            $table->timestamps();
            $table->unique(['user_id', 'dance_class_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('waitlist_entries');
    }
};
