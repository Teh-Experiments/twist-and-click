<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** The activity log in Settings > System: who did what that matters (App\Support\Security\Audit). */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('audit_events', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            // Kept as written, so the log still says who after the account is gone or a copy is restored.
            $table->string('user_name', 120)->nullable();
            $table->string('action', 40);
            $table->string('detail', 255)->nullable();
            $table->string('ip', 45)->nullable();
            // With a default for the same reason as available_at in outbox_messages.
            $table->timestamp('created_at')->useCurrent()->index();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('audit_events');
    }
};
