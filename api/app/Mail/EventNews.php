<?php

namespace App\Mail;

use App\Enums\NoticeGroup;
use App\Models\Event;
use App\Models\EventDate;
use App\Support\Events\EventDates;
use App\Support\Mail\SchoolMail;
use App\Support\Push\GoesToPhones;
use App\Support\Push\PushText;
use App\Support\Schedule\SessionScheduler;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

/**
 * Tells a student about a school event, when the manager ticked "Email
 * students about it": a new one, one that is cancelled, or one whose dates
 * changed. Students can turn these emails off in their profile.
 */
class EventNews extends Mailable implements GoesToPhones
{
    use SerializesModels;

    /** @param  string  $what  published, cancelled or changed */
    public function __construct(public readonly Event $event, public readonly string $what) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: __('mail.event_'.$this->news().'_subject', ['event' => $this->event->name]));
    }

    /** What the email says: "changed" with no date left to come has none to give (undated). */
    private function news(): string
    {
        return $this->what === 'changed' && $this->dates() === [] ? 'undated' : $this->what;
    }

    /** @return list<string> The dates to come, six at most. */
    private function dates(): array
    {
        $locale = $this->locale ?? app()->getLocale();

        // As text: "1. Februar" would start a list and lose its number.
        return array_map(fn (EventDate $d) => SchoolMail::text(EventDates::describe($d, $locale)), $this->toCome());
    }

    /** @return list<EventDate> */
    private function toCome(): array
    {
        $today = app(SessionScheduler::class)->today()->toDateString();

        return $this->event->dates()->get()
            ->reject(fn (EventDate $d) => $d->cancelled || ($d->ends_on ?? $d->starts_on)->toDateString() < $today)
            ->take(6)->values()->all();
    }

    public static function noticeGroup(): NoticeGroup
    {
        return NoticeGroup::Events;
    }

    public static function noticeKind(): string
    {
        return 'event';
    }

    public function toPush(): PushText
    {
        $news = $this->news();
        $dates = $news === 'cancelled' ? [] : array_map(fn (EventDate $d) => EventDates::describe($d, app()->getLocale()), $this->toCome());

        return new PushText(
            __("mail.event_{$news}_title"),
            $this->event->name.($news === 'undated' ? '. '.__('mail.event_undated_text') : '').($dates === [] ? '' : ':'),
            'student/events/'.$this->event->id,
            $dates,
        );
    }

    public function content(): Content
    {
        return new Content(markdown: 'mail.event-news', with: [
            'school' => SchoolMail::school(),
            'title' => __('mail.event_'.$this->news().'_title'),
            'undated' => $this->news() === 'undated',
            'name' => SchoolMail::text($this->event->name),
            'tagline' => $this->event->tagline === null ? null : SchoolMail::text($this->event->tagline),
            'dates' => $this->what === 'cancelled' ? [] : $this->dates(),
            'place' => SchoolMail::text($this->event->room_id ? $this->event->room->name : $this->event->venue),
            'price' => $this->event->price === null ? null : SchoolMail::text($this->event->price),
            'url' => SchoolMail::appUrl('student/events/'.$this->event->id),
        ]);
    }
}
