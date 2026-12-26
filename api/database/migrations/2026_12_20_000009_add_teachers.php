<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Teacher accounts (role "teacher") and the classes each one teaches.
 *
 * A teacher sees either the whole calendar or only their own classes
 * (teacher_scope). Classes keep their old free-text teacher_name: there is no
 * email to make an account from it, so it stays on show until the school
 * picks teacher accounts for the class. In School > Teachers each old name
 * offers to become an account, which then takes over every class that had it.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            // 'all' or 'assigned' (App\Enums\TeacherScope); null for other roles.
            $table->string('teacher_scope', 20)->nullable();
        });

        Schema::create('class_teacher', function (Blueprint $table) {
            $table->foreignId('dance_class_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->primary(['dance_class_id', 'user_id']);
            $table->index('user_id');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('class_teacher');
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn('teacher_scope');
        });
    }
};
