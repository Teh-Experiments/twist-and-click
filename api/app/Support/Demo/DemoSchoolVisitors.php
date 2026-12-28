<?php

namespace App\Support\Demo;

use App\Enums\DanceRole;
use App\Enums\SessionStatus;
use App\Models\ClassSession;
use App\Models\Term;
use Carbon\CarbonImmutable;

/**
 * Two dancers from another city who come to a single class: the next one in
 * pairs from the day after tomorrow on. A leader and a follower, so the
 * balance of the class stays as it was.
 */
class DemoSchoolVisitors
{
    public function create(Term $term): void
    {
        $session = ClassSession::query()
            ->where('term_id', $term->id)
            ->where('status', SessionStatus::Scheduled)
            ->where('starts_at', '>', CarbonImmutable::now()->addDays(2))
            ->whereHas('danceClass.discipline', fn ($q) => $q->where('partnered', true))
            ->orderBy('starts_at')->orderBy('id')
            ->first();
        $session?->visitors()->createMany([
            ['name' => 'Inês Duarte', 'role' => DanceRole::Follower, 'note' => 'De visita desde Lisboa'],
            ['name' => 'Rui Tavares', 'role' => DanceRole::Leader, 'note' => 'De visita desde Lisboa'],
        ]);
    }
}
