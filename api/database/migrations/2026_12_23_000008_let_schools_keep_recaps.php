<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /** A school can keep its recap videos: no number of days means no last day. */
    public function up(): void
    {
        Schema::table('settings', fn (Blueprint $table) => $table->unsignedSmallInteger('recap_days')->nullable()->default(60)->change());
    }

    public function down(): void
    {
        // The longest there was, so that going back deletes as little as possible.
        DB::table('settings')->whereNull('recap_days')->update(['recap_days' => 180]);
        Schema::table('settings', fn (Blueprint $table) => $table->unsignedSmallInteger('recap_days')->default(60)->change());
    }
};
