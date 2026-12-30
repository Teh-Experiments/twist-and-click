<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** What the school chose in Settings, in a single row. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('settings', function (Blueprint $table) {
            $table->id();
            $table->string('school_name');
            $table->string('timezone', 64)->default('Europe/Madrid');
            $table->string('locale', 5)->default('es');
            // ISO 4217.
            $table->string('currency', 3)->default('EUR');
            // How students and teachers reach the school, shown to them once logged in.
            $table->string('contact_phone', 40)->nullable();
            $table->string('contact_email')->nullable();

            // The look. The logo is a small data URL, so it needs no upload folder on the school's hosting.
            $table->string('skin', 20)->default('escenario');
            $table->string('accent_color', 7)->nullable();
            $table->mediumText('logo')->nullable();
            // 'light', 'dark' or 'system', the same for everyone; null while each person picks their own.
            $table->string('theme_lock', 10)->nullable();

            // Absences: until how long before a class they earn a recovery, how many a
            // student can report per term, all their classes together (null: no limit) and for how many days after the
            // missed class a recovery can be used (null: always).
            $table->unsignedTinyInteger('absence_notice_hours')->default(4);
            $table->unsignedTinyInteger('max_absences_per_term')->nullable();
            $table->unsignedSmallInteger('recovery_days')->nullable();
            // Open spots, and how many leaders or followers must be missing before they are offered.
            $table->boolean('open_spots_enabled')->default(true);
            $table->unsignedTinyInteger('open_spots_from')->default(1);
            // Whether students can put themselves on a waiting list; off, only managers do.
            $table->boolean('waitlist_join_enabled')->default(true);
            // Whether students can ask for a partner in their classes; off, only managers link partners.
            $table->boolean('partner_requests_enabled')->default(true);
            $table->boolean('bulletin_board_enabled')->default(true);
            $table->boolean('achievements_enabled')->default(true);
            // Families of badges the school switched off, as a list of their keys.
            $table->json('achievement_families_off')->nullable();
            // Class recaps: for how many days they stay (null: always) and the disk space they may take.
            $table->boolean('recaps_enabled')->default(false);
            $table->unsignedSmallInteger('recap_days')->nullable()->default(60);
            $table->unsignedInteger('recap_space_mb')->default(5120);

            // The school's email account, instead of the one in api/.env. The password is encrypted.
            $table->string('mail_host')->nullable();
            $table->unsignedSmallInteger('mail_port')->nullable();
            $table->string('mail_username')->nullable();
            $table->text('mail_password')->nullable();
            $table->string('mail_from_address')->nullable();
            $table->string('mail_from_name')->nullable();
            $table->unsignedSmallInteger('mail_hourly_limit')->default(100);
            // The most in any 24 hours, for providers that count by day (Gmail, Hostinger...). Null: no daily limit.
            $table->unsignedInteger('mail_daily_limit')->nullable();
            // When a test email or a first invitation went out with this account; another account clears it.
            $table->timestamp('mail_tested_at')->nullable();
            // Notifications on phones and computers, and the school's own pair of keys for them.
            $table->boolean('push_enabled')->default(true);
            $table->string('push_public_key', 100)->nullable();
            $table->text('push_private_key')->nullable();

            // Whether students, and teachers, can turn on two-step login, and whether managers must: they hold everyone's data.
            $table->boolean('two_factor_students')->default(false);
            $table->boolean('two_factor_teachers')->default(false);
            $table->boolean('two_factor_managers')->default(false);
            // Deletes by itself the data of students who left this many years ago; null: never.
            $table->unsignedTinyInteger('erase_former_after_years')->nullable();
            // The app writes the redirect to HTTPS in the .htaccess, and puts it back after updates.
            $table->boolean('force_https')->default(false);
            // Asks once a day whether a newer version is out.
            $table->boolean('update_check')->default(true);
            // Where the code this school runs is published, when it changed it; null: the address that comes with the version.
            $table->string('source_url')->nullable();
            // What the example school created, to remove it later without touching what the school added itself.
            $table->json('demo_data')->nullable();
            $table->timestamps();
        });
    }
};
