<?php

namespace App\Mail;

use App\Enums\BoardInterestStatus;
use App\Enums\NoticeGroup;
use App\Models\BoardInterest;
use App\Models\User;
use App\Support\Mail\LooksAgain;
use App\Support\Mail\MailText;
use App\Support\Partners\BulletinBoard;
use App\Support\Push\GoesToPhones;
use App\Support\Push\PushText;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

/**
 * News of the bulletin board: "interested" (someone would like to be in touch
 * with whoever posted) or "accepted" (whoever posted said yes, and this is
 * their email address). The address is only in the email: a notification
 * sends them to the board, where it is too, since anyone can see a locked phone.
 */
class BoardNews extends Mailable implements GoesToPhones, LooksAgain
{
    public readonly int $interestId;

    /** The one it tells about: who is interested, or who posted. */
    public readonly string $name;

    /** Of "accepted": how to write to them. */
    public readonly ?string $address;

    public readonly string $kind;

    /** The class, or the style to practise. */
    public readonly string $what;

    public readonly string $term;

    /** @param  'interested'|'accepted'  $news */
    public function __construct(public readonly string $news, BoardInterest $interest)
    {
        $post = $interest->post;
        $this->interestId = $interest->id;
        $this->name = $news === 'accepted' ? $post->user->name : $interest->user->name;
        $this->address = $news === 'accepted' ? $post->user->email : null;
        $this->kind = $post->kind->value;
        $this->what = $post->title();
        $this->term = (string) $post->term?->name;
    }

    /**
     * Nothing to answer once they changed their mind, or it was answered
     * already. And what the board no longer shows is not told either: with the
     * board off, or once one of the two has left the school.
     */
    public function asItStands(User $to): ?Mailable
    {
        $status = $this->news === 'accepted' ? BoardInterestStatus::Accepted : BoardInterestStatus::Pending;

        if (! BulletinBoard::enabled()) {
            return null;
        }
        $active = fn ($q) => $q->where('active', true);
        $interest = BoardInterest::query()->with(BulletinBoard::INTEREST_WITH)->whereKey($this->interestId)->where('status', $status)
            ->whereHas('user', $active)->whereHas('post.user', $active)->first();
        // An address given stays with them once the post is down; a question can't be answered then.
        if ($interest && $this->news === 'interested' && ! app(BulletinBoard::class)->shows($interest->board_post_id)) {
            return null;
        }

        // With the name and address they have now.
        return $interest ? new self($this->news, $interest) : null;
    }

    public function envelope(): Envelope
    {
        return new Envelope(subject: __("mail.board_{$this->news}_subject", ['name' => MailText::line($this->name)]));
    }

    public static function noticeGroup(): NoticeGroup
    {
        return NoticeGroup::Partner;
    }

    public static function noticeKind(): string
    {
        return 'partner';
    }

    public function toPush(): PushText
    {
        $facts = $this->facts();

        return new PushText(
            __("mail.board_{$this->news}_title", $facts),
            __("mail.board_{$this->news}_{$this->kind}", $facts).' '.__("mail.board_{$this->news}_next"),
            'student/board',
            person: $this->name,
        );
    }

    public function content(): Content
    {
        $facts = array_map(fn (string $fact) => MailText::text($fact), $this->facts());

        return new Content(markdown: 'mail.board-news', with: [
            'school' => MailText::school(),
            'title' => __("mail.board_{$this->news}_title", $facts),
            'body' => __("mail.board_{$this->news}_{$this->kind}", $facts),
            'next' => $this->address === null
                ? __("mail.board_{$this->news}_next")
                : __('mail.board_accepted_write', ['email' => MailText::text($this->address)]),
            'url' => MailText::appUrl('student/board'),
        ]);
    }

    /** @return array<string, string> */
    private function facts(): array
    {
        return ['name' => MailText::line($this->name), 'what' => $this->what, 'term' => $this->term];
    }
}
