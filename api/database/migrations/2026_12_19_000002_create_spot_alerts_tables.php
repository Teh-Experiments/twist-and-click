<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Open spot emails, chosen by each student per class (off until they turn
 * them on), and the emails already sent, so nobody gets two for the same date.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('spot_alerts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('dance_class_id')->constrained()->cascadeOnDelete();
            $table->timestamps();
            $table->unique(['user_id', 'dance_class_id']);
            $table->index('dance_class_id');
        });

        Schema::create('spot_alert_sends', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('class_session_id')->constrained()->cascadeOnDelete();
            $table->dateTime('sent_at');
            $table->unique(['user_id', 'class_session_id']);
            $table->index('class_session_id');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('spot_alert_sends');
        Schema::dropIfExists('spot_alerts');
    }
};
