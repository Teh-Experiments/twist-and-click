<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * A term can offer several prices, one per unit (for example 50 a month or
 * 140 a quarter, cheaper for paying at once), and each enrolment says which
 * one the student pays. terms.price_unit becomes the default option; the
 * term's single price moves into term_prices. A class's own prices are per
 * unit too.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('term_prices', function (Blueprint $table) {
            $table->id();
            $table->foreignId('term_id')->constrained()->cascadeOnDelete();
            // App\Enums\PriceUnit: term, quarter, month, week or class.
            $table->string('price_unit', 10);
            $table->decimal('price', 8, 2);
            $table->timestamps();
            $table->unique(['term_id', 'price_unit']);
        });

        $now = now();
        foreach (DB::table('terms')->whereNotNull('price')->get(['id', 'price', 'price_unit']) as $t) {
            DB::table('term_prices')->insert([
                'term_id' => $t->id, 'price_unit' => $t->price_unit, 'price' => $t->price,
                'created_at' => $now, 'updated_at' => $now,
            ]);
        }

        Schema::table('class_prices', function (Blueprint $table) {
            $table->string('price_unit', 10)->default('term');
        });
        foreach (DB::table('terms')->get(['id', 'price_unit']) as $t) {
            DB::table('class_prices')->where('term_id', $t->id)->update(['price_unit' => $t->price_unit]);
        }
        // The new unique index starts with term_id, so MySQL keeps an index for the foreign key.
        Schema::table('class_prices', function (Blueprint $table) {
            $table->unique(['term_id', 'dance_class_id', 'price_unit']);
        });
        Schema::table('class_prices', function (Blueprint $table) {
            $table->dropUnique(['term_id', 'dance_class_id']);
        });

        Schema::table('enrolments', function (Blueprint $table) {
            // The price option the student pays; empty for the term's default.
            $table->string('price_unit', 10)->nullable();
        });

        Schema::table('terms', function (Blueprint $table) {
            $table->dropColumn('price');
        });
    }

    public function down(): void
    {
        Schema::table('terms', function (Blueprint $table) {
            $table->decimal('price', 8, 2)->nullable();
        });
        foreach (DB::table('term_prices')->get() as $p) {
            DB::table('terms')->where('id', $p->term_id)->where('price_unit', $p->price_unit)->update(['price' => $p->price]);
        }
        Schema::table('enrolments', function (Blueprint $table) {
            $table->dropColumn('price_unit');
        });
        // One class price per term again: the one for the term's default option.
        foreach (DB::table('terms')->get(['id', 'price_unit']) as $t) {
            DB::table('class_prices')->where('term_id', $t->id)->where('price_unit', '!=', $t->price_unit)->delete();
        }
        Schema::table('class_prices', function (Blueprint $table) {
            $table->unique(['term_id', 'dance_class_id']);
        });
        Schema::table('class_prices', function (Blueprint $table) {
            $table->dropUnique(['term_id', 'dance_class_id', 'price_unit']);
            $table->dropColumn('price_unit');
        });
        Schema::dropIfExists('term_prices');
    }
};
