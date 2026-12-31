<?php

namespace App\Support\Demo;

use App\Enums\Role;
use App\Enums\TeacherScope;
use App\Models\User;
use App\Support\Demo\Schools\DemoSchoolProfile;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

/** Who teaches and who studies at the example school. */
class DemoSchoolPeople
{
    /**
     * The school's teachers, who cannot log in, except its login teacher
     * when a teacher who can is given: they get that teacher's classes.
     *
     * @return array<string, User> by first name
     */
    public function teachers(DemoSchoolProfile $school, ?User $teacher): array
    {
        $password = Hash::make(Str::random(40));
        $teachers = [];
        foreach ($school->teachers() as $name) {
            $teachers[$name] = $name === $school->loginTeacher() && $teacher ? $teacher : User::query()->create([
                'name' => $name,
                'email' => Str::slug($name).'.teacher@'.DemoSchool::EMAIL_DOMAIN,
                'password' => $password,
                'role' => Role::Teacher,
                'teacher_scope' => TeacherScope::Assigned,
            ]);
        }

        return $teachers;
    }

    /** @return Collection<int, User> */
    public function students(DemoSchoolProfile $school): Collection
    {
        // They cannot log in: nobody knows this password.
        $password = Hash::make(Str::random(40));

        return collect($school->studentNames())->map(fn (string $name) => User::query()->create([
            'name' => $name,
            'email' => Str::slug($name, '.').'@'.DemoSchool::EMAIL_DOMAIN,
            'password' => $password,
            'role' => Role::Student,
            'active' => true,
        ]));
    }
}
