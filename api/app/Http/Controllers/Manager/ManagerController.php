<?php

namespace App\Http\Controllers\Manager;

use App\Enums\Role;
use App\Http\Controllers\Controller;
use App\Models\User;
use App\Rules\EmailWithDomain;
use App\Rules\PlainName;
use App\Support\Mail\Invitations;
use App\Support\Security\Audit;
use App\Support\System\Languages;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

/**
 * The school's managers, in Settings > Managers. A manager invites another
 * with their own password, and the rest get an email about it; the new one
 * sets a password from the invitation. Managers are deactivated, not
 * deleted, and nobody can deactivate themselves, so the school always keeps
 * at least one.
 */
class ManagerController extends Controller
{
    public function __construct(private readonly Invitations $invitations) {}

    public function index(Request $request): JsonResponse
    {
        $managers = User::query()->where('role', Role::Manager)->whereNull('erased_at')->orderByDesc('active')->orderBy('name')->get();

        return response()->json(['data' => $managers->map(fn (User $m) => $this->present($m, $request->user()))]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => ['required', 'string', 'max:120', new PlainName],
            'email' => ['bail', 'required', 'email', 'max:255', new EmailWithDomain],
            'locale' => ['nullable', Rule::in(Languages::ALL)],
            'current_password' => ['bail', 'required', 'string', 'current_password'],
        ]);
        // Only now, so a borrowed session does not learn who is registered either.
        $request->validate(['email' => [Rule::unique('users')]]);
        $manager = User::query()->create(Arr::except($data, 'current_password') + ['role' => Role::Manager, 'password' => Str::random(40)]);
        $sent = $this->invitations->send($manager);
        Audit::record('manager_added', detail: "{$manager->name} ({$manager->email})", about: $manager);

        return response()->json([
            'data' => $this->present($manager->refresh(), $request->user()),
            'invitation_sent' => $sent,
        ], 201);
    }

    /**
     * @response array{
     *   data: array{
     *     id: int,
     *     name: string,
     *     email: string,
     *     active: bool,
     *     invitation_pending: bool,
     *     never_invited: bool,
     *     is_me: bool
     *   }
     * }
     */
    public function update(Request $request, User $manager): JsonResponse
    {
        $this->ensureManager($manager);
        // No email: another manager's address is theirs to change, with their password
        // (Profile), so a manager session cannot move a colleague's account elsewhere.
        $data = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:120', new PlainName],
            'active' => ['sometimes', 'boolean'],
        ]);
        if (array_key_exists('active', $data)) {
            // The boolean rule also lets 0, "0" and "1" through.
            $data['active'] = $request->boolean('active');
        }
        abort_if(($data['active'] ?? true) === false && $manager->is($request->user()), 422, __('managers.not_yourself'));

        $manager = DB::transaction(function () use ($manager, $data) {
            // Whoever deactivates is an active manager, unless they are being deactivated at this very moment.
            $managers = User::query()->where('role', Role::Manager)->orderBy('id')->lockForUpdate()->get();
            $others = $managers->contains(fn (User $m) => $m->active && ! $m->is($manager));
            abort_if(($data['active'] ?? true) === false && ! $others, 422, __('managers.last_one'));
            $manager = $managers->findOrFail($manager->id);
            $manager->update($data);

            return $manager;
        }, attempts: 3);
        if ($manager->wasChanged('active')) {
            Audit::record($manager->active ? 'manager_activated' : 'manager_deactivated', detail: "{$manager->name} ({$manager->email})", about: $manager);
        }

        return response()->json(['data' => $this->present($manager, $request->user())]);
    }

    public function invite(Request $request, User $manager): JsonResponse
    {
        $this->ensureManager($manager);
        abort_unless($manager->active, 422, __('students.inactive'));
        abort_unless($this->invitations->send($manager), 503, __('passwords.mail_failed'));

        return response()->json(['invitation_sent' => true]);
    }

    private function ensureManager(User $user): void
    {
        abort_unless($user->hasRole(Role::Manager), 404);
    }

    /** @return array<string, mixed> */
    private function present(User $m, User $me): array
    {
        return [
            'id' => $m->id,
            'name' => $m->name,
            'email' => $m->email,
            'active' => $m->active,
            'invitation_pending' => $m->invited_at !== null,
            'never_invited' => $m->neverInvited(),
            'is_me' => $m->is($me),
        ];
    }
}
