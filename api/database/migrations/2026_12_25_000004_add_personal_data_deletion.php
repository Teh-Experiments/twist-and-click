<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * A person's data can be deleted for good: the account stays, without a
 * name, email or phone, so the school's figures still add up (erased_at).
 * A school can have that done by itself to students who left a number of
 * years ago (erase_former_after_years; null: never).
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dateTime('erased_at')->nullable();
        });
        Schema::table('settings', function (Blueprint $table) {
            $table->unsignedTinyInteger('erase_former_after_years')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('settings', function (Blueprint $table) {
            $table->dropColumn('erase_former_after_years');
        });
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn('erased_at');
        });
    }
};
