<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Room for prices in currencies with many zeros, such as 1,500,000 pesos a term. */
return new class extends Migration
{
    private const TABLES = ['term_prices' => true, 'class_prices' => true, 'term_bundles' => false];

    public function up(): void
    {
        $this->resize(12);
    }

    public function down(): void
    {
        $this->resize(8);
    }

    private function resize(int $digits): void
    {
        foreach (self::TABLES as $name => $forCouples) {
            Schema::table($name, function (Blueprint $table) use ($digits, $forCouples) {
                $table->decimal('price', $digits, 2)->change();
                if ($forCouples) {
                    $table->decimal('couple_price', $digits, 2)->nullable()->change();
                }
            });
        }
    }
};
