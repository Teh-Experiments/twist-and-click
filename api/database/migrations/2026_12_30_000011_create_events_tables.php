<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** What the school holds beyond its weekly classes: socials, parties, practices, workshops, festivals. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('events', function (Blueprint $table) {
            $table->id();
            $table->string('name', 120);
            $table->string('kind', 20);
            // Draft, published or cancelled; students see the last two.
            $table->string('state', 12)->default('draft');
            $table->string('tagline', 160)->nullable();
            $table->text('description')->nullable();
            // A room of the school, or a place elsewhere (venue and address).
            $table->foreignId('room_id')->nullable()->constrained()->nullOnDelete();
            $table->string('venue', 120)->nullable();
            $table->string('address', 200)->nullable();
            $table->string('map_url', 500)->nullable();
            // Shown as written: "5 € in advance, 8 € at the door".
            $table->string('price', 120)->nullable();
            $table->string('audience', 120)->nullable();
            $table->string('hosts', 160)->nullable();
            // The button to the school's own form or ticket page, with one of the app's labels
            // (App\Enums\EventLinkLabel), and a second link with the school's own words.
            $table->string('link_url', 500)->nullable();
            $table->string('link_label', 12)->nullable();
            $table->string('extra_url', 500)->nullable();
            $table->string('extra_label', 60)->nullable();
            // First published: what the "new" dot on the students' menu compares with.
            $table->dateTime('published_at')->nullable();
            $table->foreignId('created_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();
        });

        // Any number for an event, and none while they are still to be announced.
        Schema::create('event_dates', function (Blueprint $table) {
            $table->id();
            $table->foreignId('event_id')->constrained()->cascadeOnDelete();
            $table->date('starts_on');
            // Only for a run of days, such as a weekend festival.
            $table->date('ends_on')->nullable();
            // "HH:MM" on the clock of the school; an end before the start is after midnight.
            $table->string('starts_at', 5)->nullable();
            $table->string('ends_at', 5)->nullable();
            $table->string('note', 80)->nullable();
            $table->boolean('cancelled')->default(false);
            $table->timestamps();
            $table->index('starts_on');
        });

        Schema::create('event_posters', function (Blueprint $table) {
            $table->id();
            $table->foreignId('event_id')->unique()->constrained()->cascadeOnDelete();
            // A small data URL, like the logo, so it needs no upload folder on the school's hosting.
            $table->mediumText('image');
            // For the poster's address, so lists need not load the image.
            $table->string('fingerprint', 10);
            $table->timestamps();
        });
    }
};
