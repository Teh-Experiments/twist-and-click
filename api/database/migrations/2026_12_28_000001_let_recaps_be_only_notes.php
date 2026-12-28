<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * The recap of a class date can be its notes alone, so it may have no
     * file, and the notes have room for what the class covered.
     */
    public function up(): void
    {
        Schema::table('session_recaps', function (Blueprint $table) {
            $table->string('file', 64)->nullable()->change();
            $table->text('note')->nullable()->change();
        });
    }

    public function down(): void
    {
        DB::table('session_recaps')->whereNull('file')->delete();
        DB::table('session_recaps')->whereRaw('length(note) > 300')->update(['note' => DB::raw('substr(note, 1, 300)')]);
        Schema::table('session_recaps', function (Blueprint $table) {
            $table->string('file', 64)->nullable(false)->change();
            $table->string('note', 300)->nullable()->change();
        });
    }
};
