<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * MariaDB before 10.10 sets a table's first timestamp to the current time
 * whenever the row changes, unless it has a default of its own. Deleting a
 * person's data moved their lines of the activity to that moment.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('audit_events', fn (Blueprint $table) => $table->timestamp('created_at')->useCurrent()->change());
        Schema::table('outbox_messages', fn (Blueprint $table) => $table->timestamp('available_at')->useCurrent()->change());
        Schema::table('push_messages', fn (Blueprint $table) => $table->timestamp('available_at')->useCurrent()->change());
    }

    public function down(): void
    {
        // The dates stay right.
    }
};
