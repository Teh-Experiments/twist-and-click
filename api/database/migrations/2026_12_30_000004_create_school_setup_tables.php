<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** What a school sets up before its classes: disciplines with their levels, rooms, terms and holidays. */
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
            // #rrggbb. Null: the app picks one.
            $table->string('colour', 7)->nullable();
            $table->timestamps();
        });

        Schema::create('levels', function (Blueprint $table) {
            $table->id();
            $table->foreignId('discipline_id')->constrained()->cascadeOnDelete();
            $table->string('name', 80);
            // Lower position = easier level. Used to know who can take an open spot.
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
            // Which of its prices (term_prices) a student pays unless their enrolment says another (App\Enums\PriceUnit).
            $table->string('price_unit', 10)->default('term');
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
};
