<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** The most students a weekly class takes in one term, when it is not its room's capacity. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('class_limits', function (Blueprint $table) {
            $table->id();
            $table->foreignId('term_id')->constrained()->cascadeOnDelete();
            $table->foreignId('dance_class_id')->constrained()->cascadeOnDelete();
            $table->unsignedSmallInteger('max_students');
            $table->timestamps();
            $table->unique(['term_id', 'dance_class_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('class_limits');
    }
};
