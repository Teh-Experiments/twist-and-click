<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** People without an account who come to one date of a class only, such as a dancer visiting from another city. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('session_visitors', function (Blueprint $table) {
            $table->id();
            $table->foreignId('class_session_id')->constrained()->cascadeOnDelete();
            $table->string('name', 120);
            // Null in classes without partner roles.
            $table->string('role', 10)->nullable();
            $table->string('note', 200)->nullable();
            // What they pay for it; null is the class's price for a single class (visit_prices).
            $table->decimal('price', 12, 2)->nullable();
            // The manager or teacher who wrote them down.
            $table->foreignId('added_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('session_visitors');
    }
};
