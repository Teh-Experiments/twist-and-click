<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Prices, for the income the school can expect (it does not take payments).
 *
 * A term has the price of one weekly class for the whole term, and any class
 * can have a different price in that term (class_prices). Empty means not
 * priced yet. The school's currency is an ISO 4217 code, euros by default.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('settings', function (Blueprint $table) {
            $table->string('currency', 3)->default('EUR');
        });

        Schema::table('terms', function (Blueprint $table) {
            $table->decimal('price', 8, 2)->nullable();
        });

        Schema::create('class_prices', function (Blueprint $table) {
            $table->id();
            $table->foreignId('term_id')->constrained()->cascadeOnDelete();
            $table->foreignId('dance_class_id')->constrained()->cascadeOnDelete();
            $table->decimal('price', 8, 2);
            $table->timestamps();
            $table->unique(['term_id', 'dance_class_id']);
            $table->index('dance_class_id');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('class_prices');
        Schema::table('terms', function (Blueprint $table) {
            $table->dropColumn('price');
        });
        Schema::table('settings', function (Blueprint $table) {
            $table->dropColumn('currency');
        });
    }
};
