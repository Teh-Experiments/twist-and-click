<?php

namespace App\Http\Controllers;

use App\Enums\NoticeGroup;
use App\Http\Resources\PushDeviceResource;
use App\Models\PushDevice;
use App\Models\User;
use App\Rules\BrowserKey;
use App\Support\Push\DeviceName;
use App\Support\Push\Notices;
use App\Support\Push\PushDevices;
use App\Support\Push\PushKeys;
use App\Support\Push\PushQueue;
use App\Support\Push\PushServices;
use App\Support\System\SwitchedOff;
use Closure;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Validation\Rule;

/** Notifications on the logged-in person's phones and computers: which devices, and for what. */
class PushController extends Controller
{
    /**
     * @response array{
     *   enabled: bool,
     *   key: string|null,
     *   devices: list<PushDeviceResource>,
     *   gone: list<int>,
     *   choices: list<array{group: 'classes'|'spots'|'partner'|'events'|'reminders'|'teachers', push: bool, email: bool, can_be_off: bool}>
     * }
     */
    public function show(Request $request, PushKeys $keys): JsonResponse
    {
        $user = $request->user();
        $enabled = PushDevices::enabled();

        return response()->json([
            'enabled' => $enabled,
            // What the browser needs to turn them on.
            'key' => $enabled ? $keys->public() : null,
            'devices' => PushDeviceResource::collection($user->pushDevices()->orderBy('id')->get())->resolve($request),
            // Those whose browser has another address now, for it to say so.
            'gone' => PushDevices::gone($user),
            'choices' => $this->choices($user),
        ]);
    }

    /** Turns them on in this browser, or says again that they are (its address can change). */
    public function store(Request $request, PushDevices $devices): JsonResponse
    {
        SwitchedOff::unless(PushDevices::enabled(), __('push.off'));
        $data = $request->validate([
            'endpoint' => ['bail', 'required', 'string', 'max:2000', fn (string $attribute, mixed $value, Closure $fail) => PushServices::knows($value) || $fail(__('push.unknown_service'))],
            'public_key' => ['bail', 'required', 'string', 'max:100', BrowserKey::public()],
            'auth_token' => ['bail', 'required', 'string', 'max:40', BrowserKey::secret()],
        ]);
        $device = $devices->add($request->user(), $data['endpoint'], $data['public_key'], $data['auth_token'], DeviceName::from($request->userAgent()));

        return (new PushDeviceResource($device))->response()->setStatusCode(201);
    }

    public function destroy(Request $request, int $device): Response
    {
        // Gone already is as good: another tab or a notification that found nobody there.
        PushDevice::query()->where('user_id', $request->user()->id)->whereKey($device)->delete();

        return response()->noContent();
    }

    /**
     * How to be told about one kind of news.
     *
     * @response array{choices: list<array{group: 'classes'|'spots'|'partner'|'events'|'reminders'|'teachers', push: bool, email: bool, can_be_off: bool}>}
     */
    public function choose(Request $request, Notices $notices): JsonResponse
    {
        $user = $request->user();
        $groups = NoticeGroup::for($user->role);
        $data = $request->validate([
            'group' => ['required', 'string', Rule::in(array_column($groups, 'value'))],
            'push' => ['required', 'boolean'],
            'email' => ['required', 'boolean', fn (string $attribute, mixed $value, Closure $fail) => $value || $request->boolean('push')
                || NoticeGroup::tryFrom($request->string('group')->toString())?->canBeOff() || $fail(__('push.one_way'))],
        ]);
        $notices->choose($user, NoticeGroup::from($data['group']), $data['push'], $data['email']);

        return response()->json(['choices' => $this->choices($user)]);
    }

    /** One to each of their devices now. "sent" says how many took it. */
    public function test(Request $request, PushQueue $phones): JsonResponse
    {
        SwitchedOff::unless(PushDevices::enabled(), __('push.off'));

        return response()->json(['sent' => $phones->test($request->user())]);
    }

    /** @return list<array{group: string, push: bool, email: bool, can_be_off: bool}> one for each kind of news they get */
    private function choices(User $user): array
    {
        return array_map(fn (NoticeGroup $g) => ['group' => $g->value, ...Notices::choice($user, $g), 'can_be_off' => $g->canBeOff()], NoticeGroup::for($user->role));
    }
}
