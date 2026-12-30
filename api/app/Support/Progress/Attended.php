<?php

namespace App\Support\Progress;

use Illuminate\Support\Collection;

/** Some classes of a student's own that were held: how many they danced, and how they missed the rest. */
final readonly class Attended
{
    private function __construct(
        public int $held,
        public int $danced,
        /** Missed with notice in time. */
        public int $notices,
        /** Missed with a late notice, or without a word. */
        public int $late,
        /** Of the classes danced. */
        public int $minutes,
    ) {}

    /** @param  Collection<int, HistoryEntry>  $classes */
    public static function of(Collection $classes): self
    {
        $danced = $classes->filter(fn (HistoryEntry $e) => $e->danced());
        $notices = $classes->filter(fn (HistoryEntry $e) => $e->outcome === HistoryEntry::NOTICE)->count();

        return new self(
            held: $classes->count(),
            danced: $danced->count(),
            notices: $notices,
            late: $classes->count() - $danced->count() - $notices,
            minutes: (int) $danced->sum(fn (HistoryEntry $e) => $e->minutes()),
        );
    }

    /** The part they came to, from 0 to 1; null without any class. */
    public function rate(): ?float
    {
        return $this->held ? round($this->danced / $this->held, 4) : null;
    }
}
