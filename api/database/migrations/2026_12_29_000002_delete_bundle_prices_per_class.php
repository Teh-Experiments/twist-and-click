<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * A bundle is a price for so many classes a week, so one per class date was
 * never charged: each date costs the term's price for it. It is no longer
 * offered, and the ones typed go.
 */
return new class extends Migration
{
    public function up(): void
    {
        $this->data();
    }

    /** An older copy put back has them again (MissedDataSteps). */
    public function data(): void
    {
        DB::table('term_bundles')->where('price_unit', 'class')->delete();
    }

    public function down(): void {}
};
