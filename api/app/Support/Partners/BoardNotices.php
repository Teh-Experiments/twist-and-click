<?php

namespace App\Support\Partners;

use App\Enums\NoticeGroup;
use App\Mail\BoardNews;
use App\Models\BoardInterest;
use App\Support\Push\Notices;
use Carbon\CarbonImmutable;

/**
 * What the bulletin board tells students: that someone is interested in their
 * post, and that whoever posted wants to be in touch, with their email
 * address. A no is only seen on the board. They go the way each one chose for
 * news about partners.
 */
class BoardNotices
{
    public function __construct(private readonly Notices $notices, private readonly RepeatedNews $repeated) {}

    /** Being interested, changing their mind and being interested again tells nobody twice. */
    public function interested(BoardInterest $interest): void
    {
        $to = $interest->post->user;
        $about = $this->about($interest);
        $wait = $this->repeated->wait($to, $about, 'interested', 'not');
        if ($wait === null || ! Notices::wants($to, NoticeGroup::Partner)) {
            return;
        }
        $told = $this->notices->tell($to, new BoardNews('interested', $interest), NoticeGroup::Partner, 'partner', availableAt: CarbonImmutable::now()->addMinutes($wait));
        $this->repeated->told($to, $about, 'interested', $told);
    }

    /** Takes the news back if it has not left; once it has, the board says enough. */
    public function notInterested(BoardInterest $interest): void
    {
        $this->repeated->wait($interest->post->user, $this->about($interest), 'not', 'interested');
    }

    public function accepted(BoardInterest $interest): void
    {
        $this->notices->tell($interest->user, new BoardNews('accepted', $interest), NoticeGroup::Partner, 'partner');
    }

    private function about(BoardInterest $interest): string
    {
        return "board|{$interest->board_post_id}|{$interest->user_id}";
    }
}
