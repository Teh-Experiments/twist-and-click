<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * School setup: disciplines with ordered levels, rooms, terms and holidays.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('disciplines', function (Blueprint $table) {
            $table->id();
            $table->string('name', 80)->unique();
            // Partnered disciplines have leaders and followers (and open spots).
            $table->boolean('partnered')->default(true);
            $table->boolean('active')->default(true);
            $table->timestamps();
        });

        Schema::create('levels', function (Blueprint $table) {
            $table->id();
            $table->foreignId('discipline_id')->constrained()->cascadeOnDelete();
            $table->string('name', 80);
            // Lower position = easier level. Used for open spot eligibility.
            $table->unsignedSmallInteger('position')->default(0);
            $table->timestamps();
            $table->unique(['discipline_id', 'name']);
        });

        Schema::create('rooms', function (Blueprint $table) {
            $table->id();
            $table->string('name', 80)->unique();
            $table->unsignedSmallInteger('capacity')->nullable();
            $table->boolean('active')->default(true);
            $table->timestamps();
        });

        Schema::create('terms', function (Blueprint $table) {
            $table->id();
            $table->string('name', 80);
            $table->date('starts_on');
            $table->date('ends_on');
            // monthly, bimonthly or quarterly (App\Enums\TermPeriod).
            $table->string('period', 20);
            $table->timestamps();
        });

        Schema::create('holidays', function (Blueprint $table) {
            $table->id();
            $table->string('name', 80);
            $table->date('starts_on');
            $table->date('ends_on');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('holidays');
        Schema::dropIfExists('terms');
        Schema::dropIfExists('rooms');
        Schema::dropIfExists('levels');
        Schema::dropIfExists('disciplines');
    }
};
