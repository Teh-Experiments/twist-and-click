<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * What a term's prices are for: the whole term, each quarter, month or week,
 * or each class date (App\Enums\PriceUnit). Prices set before were for the
 * whole term.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('terms', function (Blueprint $table) {
            $table->string('price_unit', 10)->default('term');
        });
    }

    public function down(): void
    {
        Schema::table('terms', function (Blueprint $table) {
            $table->dropColumn('price_unit');
        });
    }
};
