<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** A manager can fill a missing place by hand: who did it. Null when the student took the spot themselves. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('spot_claims', function (Blueprint $table) {
            $table->foreignId('added_by')->nullable()->constrained('users')->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('spot_claims', function (Blueprint $table) {
            $table->dropConstrainedForeignId('added_by');
        });
    }
};
