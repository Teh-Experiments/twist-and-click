<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * The board where students look for someone to enrol or practise with, made
 * only of options to choose from, and who is interested in each post.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('board_posts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            // To enrol in a class together, or to practise (App\Enums\BoardKind).
            $table->string('kind', 20);
            // The class and term, of those to enrol.
            $table->foreignId('dance_class_id')->nullable()->constrained()->cascadeOnDelete();
            $table->foreignId('term_id')->nullable()->constrained()->cascadeOnDelete();
            // The style and level, of those to practise; no level is any.
            $table->foreignId('discipline_id')->nullable()->constrained()->cascadeOnDelete();
            $table->foreignId('level_id')->nullable()->constrained()->cascadeOnDelete();
            // Of those to practise, who they look for (App\Enums\BoardCompany).
            $table->string('company', 20)->nullable();
            // What the student dances, when they look for one person in a style with roles.
            $table->string('role', 20)->nullable();
            // Of those to practise: when they can, none for no preference, and what for.
            $table->json('weekdays')->nullable();
            $table->json('times')->nullable();
            $table->json('goals')->nullable();
            // Its last day on the board, and when the student took it down before.
            $table->date('until');
            $table->timestamp('closed_at')->nullable();
            $table->timestamps();
            $table->index(['closed_at', 'until']);
        });

        Schema::create('board_interests', function (Blueprint $table) {
            $table->id();
            $table->foreignId('board_post_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            // App\Enums\BoardInterestStatus.
            $table->string('status', 20)->default('pending');
            $table->timestamps();
            $table->unique(['board_post_id', 'user_id']);
        });

        Schema::table('settings', function (Blueprint $table) {
            // Whether the school has the board at all.
            $table->boolean('bulletin_board_enabled')->default(true);
        });
    }

    public function down(): void
    {
        Schema::table('settings', fn (Blueprint $table) => $table->dropColumn('bulletin_board_enabled'));
        Schema::dropIfExists('board_interests');
        Schema::dropIfExists('board_posts');
    }
};
