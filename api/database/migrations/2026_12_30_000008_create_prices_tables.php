<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Prices, for the income the school can expect: the app takes no payments.
 * A term can offer several, one per unit (50 a month or 140 a quarter, say).
 * price_unit is term, quarter, month, week or class (App\Enums\PriceUnit), and
 * couple_price is what two students enrolled together pay between them. No row
 * means that there is no price yet.
 */
return new class extends Migration
{
    public function up(): void
    {
        // What one weekly class costs.
        Schema::create('term_prices', function (Blueprint $table) {
            $table->id();
            $table->foreignId('term_id')->constrained()->cascadeOnDelete();
            $table->string('price_unit', 10);
            $table->decimal('price', 12, 2);
            $table->decimal('couple_price', 12, 2)->nullable();
            $table->timestamps();
            $table->unique(['term_id', 'price_unit']);
        });

        // The classes that cost something else in a term.
        Schema::create('class_prices', function (Blueprint $table) {
            $table->id();
            $table->foreignId('term_id')->constrained()->cascadeOnDelete();
            $table->foreignId('dance_class_id')->constrained()->cascadeOnDelete();
            $table->string('price_unit', 10)->default('term');
            $table->decimal('price', 12, 2);
            $table->decimal('couple_price', 12, 2)->nullable();
            $table->timestamps();
            $table->unique(['term_id', 'dance_class_id', 'price_unit']);
            $table->index('dance_class_id');
        });

        // A price for several weekly classes taken together, such as "Regular", 2 classes a week for 95 a month.
        Schema::create('term_bundles', function (Blueprint $table) {
            $table->id();
            $table->foreignId('term_id')->constrained()->cascadeOnDelete();
            $table->string('name', 60);
            // Weekly classes it covers.
            $table->unsignedTinyInteger('classes');
            // One of the term's own, a row for each. Never "class": each date then costs the term's price for it.
            $table->string('price_unit', 10);
            $table->decimal('price', 12, 2);
            $table->timestamps();
            $table->unique(['term_id', 'classes', 'price_unit']);
        });

        // What coming to a single class costs.
        Schema::create('visit_prices', function (Blueprint $table) {
            $table->id();
            $table->foreignId('term_id')->constrained()->cascadeOnDelete();
            // Null: any class of the term.
            $table->foreignId('dance_class_id')->nullable()->constrained()->cascadeOnDelete();
            $table->decimal('price', 12, 2);
            $table->timestamps();
            $table->unique(['term_id', 'dance_class_id']);
        });
    }
};
