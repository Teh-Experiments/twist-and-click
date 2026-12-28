<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** What coming to a single class costs in a term, and in the classes where it costs something else. */
return new class extends Migration
{
    public function up(): void
    {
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

    public function down(): void
    {
        Schema::dropIfExists('visit_prices');
    }
};
