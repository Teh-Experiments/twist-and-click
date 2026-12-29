<?php

namespace App\Support\Privacy;

use App\Models\ClassSession;
use App\Models\DanceClass;
use App\Models\Setting;
use App\Models\User;
use App\Support\Schedule\HeldDates;
use App\Support\Schedule\Substitutes;
use App\Support\Security\TwoFactor;
use App\Support\System\Languages;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Str;

/**
 * Deletes a person's data for good, as data protection law lets them ask.
 * The account itself stays, with no name, email, phone or way to log in, so
 * the classes they took still count in the school's figures; everything
 * written about them (reasons of pauses, notes, partner requests, what
 * they were told, their name in the emails and notices others got, their lines of the activity log) goes. Only for someone already
 * deactivated: nobody loses an account they are using.
 */
class ErasePerson
{
    public function __construct(private readonly TwoFactor $twoFactor, private readonly Substitutes $substitutes, private readonly NameInEmails $emails, private readonly HeldDates $held) {}

    /** False when there was nothing to do: still active, or deleted already. */
    public function erase(User $person): bool
    {
        return DB::transaction(function () use ($person) {
            // Read again once held: a manager may be reactivating them right now.
            $person = User::lock($person->id)->get($person->id);
            if ($person === null || $person->active || $person->erased_at !== null) {
                return false;
            }
            $this->substitutes->release($person);
            $this->forget($person);

            return true;
        }, attempts: 3);
    }

    /** Without asking whether they are active: for erase(), and for a copy put back that still had them (DatabaseRestore). */
    public function forget(User $person): void
    {
        $id = $person->id;
        $email = mb_strtolower($person->email);
        $name = $person->name;

        foreach (['users', 'invites'] as $broker) {
            Password::broker($broker)->deleteToken($person);
        }
        $this->twoFactor->disable($person);
        $person->forgetCalendarLink();
        $person->forceFill([
            'name' => self::name(),
            // Every account needs an address of its own; this one receives nothing.
            'email' => "deleted-{$id}@deleted.invalid",
            'phone' => null,
            'password' => Str::random(40),
            'remember_token' => null,
            'locale' => null,
            'shown_locale' => null,
            'invited_at' => null,
            'pinned_badges' => null,
            'notice_choices' => null,
            'notices_seen_at' => null,
            'reached_out_at' => null,
            'erased_at' => CarbonImmutable::now(),
        ])->save();

        DB::table('student_pauses')->where('user_id', $id)->update(['reason' => null]);
        DB::table('recovery_uses')->where('user_id', $id)->update(['note' => null]);
        DB::table('school_badge_awards')->where('user_id', $id)->update(['note' => null]);
        DB::table('teacher_absences')->where('user_id', $id)->update(['note' => null]);
        DB::table('removed_date_notices')->where('user_id', $id)->delete();
        // What they asked for and never got, and the emails written to them.
        DB::table('partner_requests')->where('user_id', $id)->orWhere('partner_id', $id)->orWhere('partner_email', $email)->delete();
        // Their posts on the bulletin board, with who was interested, and their interest in others'.
        DB::table('board_posts')->where('user_id', $id)->delete();
        DB::table('board_interests')->where('user_id', $id)->delete();
        DB::table('spot_alerts')->where('user_id', $id)->delete();
        // From before they had an account. A name is all there is to go by, and a
        // visitor since then is somebody else who has the same one.
        DB::table('session_visitors')->whereIn('name', [$name, Str::squish($name)])
            ->whereIn('class_session_id', ClassSession::query()->select('id')->where('starts_at', '<', $person->created_at))
            ->update(['name' => self::name(), 'note' => null]);
        DB::table('waitlist_entries')->where('user_id', $id)->delete();
        // No class shows them as its teacher; the dates they taught stay theirs, without the name.
        $person->taughtClasses()->get()->each(fn (DanceClass $class) => $this->held->keepTeachers($class, array_values(array_diff($class->teachers->modelKeys(), [$id]))));
        DB::table('class_teacher')->where('user_id', $id)->delete();
        DB::table('outbox_messages')->where('user_id', $id)->delete();
        // Their phones, and what was on its way to them.
        DB::table('push_devices')->where('user_id', $id)->delete();
        DB::table('push_messages')->where('user_id', $id)->delete();
        DB::table('notices')->where('user_id', $id)->delete();
        $this->emails->forget($name, self::name());
        DB::table('sessions')->where('user_id', $id)->delete();
        // The activity log keeps what was done, not by whom or from where.
        DB::table('audit_events')->where('user_id', $id)->update(['user_name' => null, 'ip' => null]);
        DB::table('audit_events')->where('detail', $name)->orWhere('detail', 'like', '%('.addcslashes($email, '%_\\').')')->update(['detail' => null]);
    }

    /** What the lists show in place of the name, in the school's language. */
    public static function name(): string
    {
        return __('privacy.deleted_person', [], Setting::current()->locale);
    }

    /**
     * A name as whoever is reading should see it: the words kept in place of a
     * deleted one, which are in the school's language on the day it was
     * deleted, in theirs.
     */
    public static function shown(string $name): string
    {
        $words = array_map(fn (string $language) => __('privacy.deleted_person', [], $language), Languages::ALL);

        return in_array($name, $words, true) ? __('privacy.deleted_person') : $name;
    }
}
