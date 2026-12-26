<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Students enrolled with a partner: two students linked in one class for one
 * term, between two dates (empty: the whole term), so each can have another
 * partner in another class, or none. Students can ask to be linked with
 * someone (partner_requests), which that person accepts and a manager
 * approves. A term's prices, and a class's own, can have a price for a
 * couple: what the two pay together.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('class_couples', function (Blueprint $table) {
            $table->id();
            $table->foreignId('dance_class_id')->constrained()->cascadeOnDelete();
            $table->foreignId('term_id')->constrained()->cascadeOnDelete();
            // The lower id first, so a couple is never kept in both orders.
            $table->foreignId('first_user_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('second_user_id')->constrained('users')->cascadeOnDelete();
            $table->date('starts_on')->nullable();
            $table->date('ends_on')->nullable();
            $table->timestamps();
            $table->index(['dance_class_id', 'term_id']);
        });

        Schema::create('partner_requests', function (Blueprint $table) {
            $table->id();
            // Who asks, for which class and term.
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('dance_class_id')->constrained()->cascadeOnDelete();
            $table->foreignId('term_id')->constrained()->cascadeOnDelete();
            // The address they typed: whether it is a student is not told to them.
            $table->string('partner_email');
            // Set once that person accepts.
            $table->foreignId('partner_id')->nullable()->constrained('users')->cascadeOnDelete();
            // pending, accepted, declined (by the partner) or rejected (by the school): App\Enums\PartnerRequestStatus.
            $table->string('status', 20)->default('pending');
            // A refusal its student has cleared: kept so the same person is not asked again.
            $table->boolean('dismissed')->default(false);
            $table->timestamps();
            $table->index(['partner_email', 'status']);
            $table->index(['dance_class_id', 'term_id']);
        });

        Schema::table('users', function (Blueprint $table) {
            $table->boolean('partner_emails')->default(true);
        });
        Schema::table('term_prices', function (Blueprint $table) {
            $table->decimal('couple_price', 8, 2)->nullable();
        });
        Schema::table('class_prices', function (Blueprint $table) {
            $table->decimal('couple_price', 8, 2)->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('class_prices', fn (Blueprint $table) => $table->dropColumn('couple_price'));
        Schema::table('term_prices', fn (Blueprint $table) => $table->dropColumn('couple_price'));
        Schema::table('users', fn (Blueprint $table) => $table->dropColumn('partner_emails'));
        Schema::dropIfExists('partner_requests');
        Schema::dropIfExists('class_couples');
    }
};
