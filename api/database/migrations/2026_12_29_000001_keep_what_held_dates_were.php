<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * What a date already held was, once its weekly class changes level, style or
 * teachers. Its teachers go where those of one date alone already are
 * (class_session_teacher and own_teacher_name), marked as the usual ones.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('class_sessions', function (Blueprint $table) {
            // A level belongs to one discipline, so it says both. Empty: the class's.
            $table->foreignId('kept_level_id')->nullable()->constrained('levels')->restrictOnDelete();
            $table->boolean('teachers_kept')->default(false);
        });
    }

    public function down(): void
    {
        Schema::table('class_sessions', function (Blueprint $table) {
            $table->dropConstrainedForeignId('kept_level_id');
            $table->dropColumn('teachers_kept');
        });
    }
};
