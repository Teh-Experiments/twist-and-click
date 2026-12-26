<?php

namespace App\Support\Demo;

use App\Enums\Role;
use App\Enums\TeacherScope;
use App\Models\Setting;
use App\Models\User;
use App\Support\Achievements\Achievements;
use App\Support\Demo\Schools\DemoSchoolProfile;
use App\Support\Demo\Schools\DemoSchools;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * Public demo (DANCE_DEMO_MODE=true in api/.env): the login page offers "Try
 * as a manager", "as a teacher" and "as a student", which open a copy of the
 * example school for that visitor alone (DemoCopies). No email leaves the app,
 * nothing can be uploaded, nobody can be added, and the email account and the
 * server's settings are closed. Every night the example school is made again.
 */
class DemoMode
{
    public const MANAGER_EMAIL = 'manager@'.DemoSchool::EMAIL_DOMAIN;

    public const TEACHER_EMAIL = 'teacher@'.DemoSchool::EMAIL_DOMAIN;

    public const STUDENT_EMAIL = 'student@'.DemoSchool::EMAIL_DOMAIN;

    /**
     * The school's look, saved at the first reset of each example school and
     * used at each one after. Its name and skin come from the example
     * school itself.
     */
    private const KEEP = ['timezone', 'locale', 'accent_color', 'theme_lock', 'logo', 'currency'];

    /** The log is emptied at a reset once it is larger than this. */
    private const MAX_LOG_BYTES = 5_000_000;

    public function __construct(
        private readonly DemoSchool $demo,
        private readonly DemoCopies $copies,
        private readonly Achievements $achievements,
    ) {}

    public static function enabled(): bool
    {
        return (bool) config('dance.demo_mode');
    }

    /** The account behind a "Try as" button, in the visitor's copy. */
    public function account(string $role): User
    {
        $email = match ($role) {
            'manager' => self::MANAGER_EMAIL,
            'teacher' => self::TEACHER_EMAIL,
            default => self::STUDENT_EMAIL,
        };
        $user = User::query()->where('email', $email)->firstOrFail();
        // They may have deactivated the demo student.
        if (! $user->active) {
            $user->update(['active' => true]);
        }

        return $user;
    }

    /**
     * What was typed for a person, without the email if theirs is one of the
     * three demo accounts: the "Try as" buttons find them by their address.
     *
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    public static function keepAddress(User $user, array $data): array
    {
        $theirs = in_array($user->email, [self::MANAGER_EMAIL, self::TEACHER_EMAIL, self::STUDENT_EMAIL], true);

        return self::enabled() && $theirs ? Arr::except($data, 'email') : $data;
    }

    /**
     * Loads the example school again (the one in DANCE_DEMO_SCHOOL, or the one
     * given), with the three demo accounts, for the visitors who come from now
     * on. The copies there were are deleted, and those visitors logged out.
     */
    public function reset(?DemoSchoolProfile $school = null): void
    {
        $school ??= DemoSchools::configured();
        $look = $this->look($school);
        $this->copies->rebuild(function () use ($school, $look) {
            Artisan::call('migrate', ['--force' => true]);
            $this->fill($school, $look);
            // As if the hourly task had run, so that no visitor waits for it.
            $this->achievements->refreshStale(PHP_INT_MAX);
        });
        $log = storage_path('logs/laravel.log');
        if (is_file($log) && filesize($log) > self::MAX_LOG_BYTES) {
            rescue(fn () => file_put_contents($log, ''), report: false);
        }
    }

    /** @param  array<string, mixed>  $look */
    private function fill(DemoSchoolProfile $school, array $look): void
    {
        Setting::query()->create([
            'school_name' => $school->name(), 'skin' => $school->skin(),
            'contact_phone' => '600 000 000', 'contact_email' => 'hola@'.$school->key().'.example',
        ] + $look + ['timezone' => 'Europe/Madrid', 'locale' => 'es']);
        User::query()->create([
            'name' => $school->managerName().' (demo)', 'email' => self::MANAGER_EMAIL, 'role' => Role::Manager,
            // Nobody types it: the login page's button logs in without one.
            'password' => Str::random(40),
        ]);
        $student = User::query()->create([
            'name' => 'Lucas (demo)', 'email' => self::STUDENT_EMAIL, 'role' => Role::Student, 'password' => Str::random(40),
        ]);
        $teacher = User::query()->create([
            'name' => $school->loginTeacher().' (demo)', 'email' => self::TEACHER_EMAIL, 'role' => Role::Teacher,
            'teacher_scope' => TeacherScope::Assigned, 'password' => Str::random(40),
        ]);
        $this->demo->build($student, $teacher, $school);
    }

    /**
     * An event as a visitor may save it: the demo takes no pictures.
     *
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    public static function withoutPoster(array $data): array
    {
        return self::enabled() ? Arr::except($data, 'poster') : $data;
    }

    /**
     * The settings to start from: saved at the first reset of each example
     * school from the install's own database, if it has one (what the install
     * wizard and Settings > Appearance set before the demo was turned on).
     * Delete the file to save them again.
     *
     * @return array<string, mixed>
     */
    private function look(DemoSchoolProfile $school): array
    {
        $file = config('dance.demo_look_file');
        $saved = is_file($file) ? (array) json_decode((string) file_get_contents($file), true) : [];
        // A file from before there were three schools holds one look, Swingeando's.
        if ($saved && ! is_array(reset($saved))) {
            $saved = [DemoSchools::DEFAULT => $saved];
        }
        if (is_array($saved[$school->key()] ?? null)) {
            return array_intersect_key($saved[$school->key()], array_flip(self::KEEP));
        }
        // Only this school's own settings count: another example school's
        // colour would hide this one's skin.
        $current = (array) rescue(fn () => DB::connection(config('dance.demo_own_connection'))->table('settings')->first(), report: false);
        $loaded = json_decode((string) ($current['demo_data'] ?? ''), true)['school'] ?? DemoSchools::DEFAULT;
        $saved[$school->key()] = $current && $loaded === $school->key()
            ? collect($current)->only(self::KEEP)->all()
            : [];
        file_put_contents($file, json_encode($saved));

        return $saved[$school->key()];
    }
}
