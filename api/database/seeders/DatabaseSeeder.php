<?php

namespace Database\Seeders;

use App\Enums\Role;
use App\Enums\TeacherScope;
use App\Models\Setting;
use App\Models\User;
use App\Support\Demo\DemoSchool;
use App\Support\Demo\Schools\DemoSchools;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

/**
 * Local development data: a manager, a teacher and a student who can log in
 * (password "password"), plus an example school the install wizard can also
 * load: Swingeando, or the one in DANCE_DEMO_SCHOOL (bosque, cabaret).
 */
class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    public function run(DemoSchool $demo): void
    {
        $school = DemoSchools::configured();
        Setting::query()->firstOrCreate([], [
            'school_name' => $school->name(),
            'timezone' => 'Europe/Madrid',
            'locale' => 'es',
            'skin' => $school->skin(),
        ]);

        User::query()->create([
            'name' => 'Demo Manager', 'email' => 'manager@example.com', 'password' => 'password', 'role' => Role::Manager,
        ]);
        $student = User::query()->create([
            'name' => 'Demo Student', 'email' => 'student@example.com', 'password' => 'password', 'role' => Role::Student,
        ]);
        // As if they had made their own password, so the app does not count them as never invited.
        $student->forceFill(['remember_token' => Str::random(60)])->save();

        // The classes of the school's login teacher (Swingeando's Lucía), and only those in the calendar.
        $teacher = User::query()->create([
            'name' => 'Demo Teacher', 'email' => 'teacher@example.com', 'password' => 'password', 'role' => Role::Teacher,
            'teacher_scope' => TeacherScope::Assigned,
        ]);

        $demo->build($student, $teacher, $school);
    }
}
