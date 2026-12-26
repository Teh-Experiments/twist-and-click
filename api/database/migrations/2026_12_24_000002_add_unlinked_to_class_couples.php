<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Couples a manager separated: they are not linked again when one of them comes back to the class. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('class_couples', function (Blueprint $table) {
            $table->boolean('unlinked')->default(false);
        });
    }

    public function down(): void
    {
        Schema::table('class_couples', function (Blueprint $table) {
            $table->dropColumn('unlinked');
        });
    }
};
