<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Who teaches one date of a weekly class, when it is not the class's own teachers. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('class_session_teacher', function (Blueprint $table) {
            $table->foreignId('class_session_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->primary(['class_session_id', 'user_id']);
        });
        Schema::table('class_sessions', function (Blueprint $table) {
            // Someone without an account, by name.
            $table->string('own_teacher_name', 120)->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('class_sessions', fn (Blueprint $table) => $table->dropColumn('own_teacher_name'));
        Schema::dropIfExists('class_session_teacher');
    }
};
