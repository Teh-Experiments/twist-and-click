<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Whether an enrolment is a place given from a waiting list, which says nothing about the student's other classes. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('enrolments', function (Blueprint $table) {
            $table->boolean('from_waitlist')->default(false);
        });
    }

    public function down(): void
    {
        Schema::table('enrolments', fn (Blueprint $table) => $table->dropColumn('from_waitlist'));
    }
};
