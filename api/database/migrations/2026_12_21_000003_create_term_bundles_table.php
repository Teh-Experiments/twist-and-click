<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Bundles: a price for a number of weekly classes taken together in a term
 * (for example "Regular", 2 classes a week, 95 a month or 270 a term), per
 * price option, so a school that charges by how many classes a week a
 * student takes can say so. One row per bundle and option.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('term_bundles', function (Blueprint $table) {
            $table->id();
            $table->foreignId('term_id')->constrained()->cascadeOnDelete();
            $table->string('name', 60);
            // Weekly classes it covers.
            $table->unsignedTinyInteger('classes');
            // App\Enums\PriceUnit: one of the term's options.
            $table->string('price_unit', 10);
            $table->decimal('price', 8, 2);
            $table->timestamps();
            $table->unique(['term_id', 'classes', 'price_unit']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('term_bundles');
    }
};
