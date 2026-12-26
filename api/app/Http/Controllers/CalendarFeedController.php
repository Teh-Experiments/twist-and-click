<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Support\Demo\DemoCopies;
use App\Support\Mail\SchoolMail;
use App\Support\Schedule\CalendarFeed;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\App;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * A student's or a teacher's private calendar link (iCalendar), which phone
 * and computer calendars subscribe to and refresh by themselves. A student's
 * has their classes and the open spots they took; a teacher's, the classes
 * they teach. Both have the school's events too, unless they turned that
 * off in their profile. The secret in the link is the only key, so it can be reset if
 * it leaks.
 */
class CalendarFeedController extends Controller
{
    /** The student's link, created the first time it is asked for. */
    public function link(Request $request): JsonResponse
    {
        // Asked for in two tabs at once, both show the same one.
        $secret = DB::transaction(function () use ($request) {
            User::lock($request->user()->id);
            $user = $request->user()->refresh();

            return $user->calendar_secret ?? $this->newSecret($user);
        }, attempts: 3);

        return response()->json(['url' => $this->url($secret)]);
    }

    /** A new link: the old one stops working. */
    public function reset(Request $request): JsonResponse
    {
        return response()->json(['url' => $this->url($this->newSecret($request->user()))]);
    }

    /**
     * Only the hash of the secret is looked up; the secret itself is kept
     * encrypted, to show the student their link again.
     */
    private function newSecret(User $user): string
    {
        $secret = Str::random(40);
        $user->forceFill(['calendar_token' => hash('sha256', $secret), 'calendar_secret' => $secret])->save();

        return $secret;
    }

    /** The file a calendar app fetches, in the language of whoever the link is. */
    public function feed(string $token, CalendarFeed $calendar, DemoCopies $copies): Response
    {
        $token = $copies->openCalendar($token);
        abort_if(strlen($token) < 40, 404);
        $user = User::query()->where('calendar_token', hash('sha256', $token))->where('active', true)->first();
        abort_if($user === null, 404);
        App::setLocale(SchoolMail::localeOf($user));

        return response($calendar->for($user), 200, [
            'Content-Type' => 'text/calendar; charset=utf-8',
            'Content-Disposition' => 'inline; filename="classes.ics"',
            'Cache-Control' => 'private, max-age=900',
        ]);
    }

    private function url(string $secret): string
    {
        return rtrim((string) config('app.url'), '/').'/api/calendar/'.app(DemoCopies::class)->calendarToken($secret).'.ics';
    }
}
