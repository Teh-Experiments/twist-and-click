<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Whether students, and teachers, can turn on two-step login. Off until the school chooses it. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('settings', function (Blueprint $table) {
            $table->boolean('two_factor_students')->default(false);
            $table->boolean('two_factor_teachers')->default(false);
        });
    }

    public function down(): void
    {
        Schema::table('settings', fn (Blueprint $table) => $table->dropColumn(['two_factor_students', 'two_factor_teachers']));
    }
};
