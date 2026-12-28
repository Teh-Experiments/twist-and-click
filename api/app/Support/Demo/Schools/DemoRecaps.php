<?php

namespace App\Support\Demo\Schools;

use App\Enums\SessionStatus;
use App\Models\ClassSession;
use App\Models\Enrolment;
use App\Models\RecapPoster;
use App\Models\SessionRecap;
use App\Models\Setting;
use App\Models\User;
use App\Support\Recaps\RecapFiles;
use App\Support\System\DataImage;
use Carbon\CarbonImmutable;

/**
 * Recaps for the example schools: about one in three classes of the last four
 * weeks has a video, and the student who can log in finds a few of their own.
 * They all play the same short drawn clip (resources/demo). As many other
 * classes have only notes.
 */
class DemoRecaps
{
    private const NOTES = [
        'Swingout desde cerrada y el giro nuevo. Fijaos en el cambio de peso del 5.',
        'La secuencia completa, primero despacio y luego con música.',
        null,
        'Repaso del ritmo base y las dos variaciones de hoy.',
    ];

    private const ONLY_NOTES = [
        "Hoy hemos visto:\n- Charleston de lado a lado\n- Entrada y salida desde el básico\n\nPara casa: practicad el triple step con música lenta.",
        "Repaso de la conexión y del paso base.\n\nLa semana que viene seguimos con los giros: traed calzado que resbale un poco.",
    ];

    /** Returns whether this switched recaps on, so removing the demo can switch them off again. */
    public function create(?User $student): bool
    {
        $now = CarbonImmutable::now();
        $held = ClassSession::query()->with('danceClass.teachers')
            ->where('status', SessionStatus::Scheduled)
            ->whereBetween('ends_at', [$now->subWeeks(4), $now])
            ->orderByDesc('starts_at')->orderBy('id')->get();
        $own = $student?->enrolments()->get()->map(fn (Enrolment $e) => "{$e->dance_class_id}/{$e->term_id}") ?? collect();
        $chosen = $held->filter(fn (ClassSession $s) => $own->contains("{$s->dance_class_id}/{$s->term_id}"))->take(3)
            ->concat($held->values()->filter(fn (ClassSession $s, int $i) => $i % 3 === 0))
            ->unique('id')->values();

        $still = 'data:image/webp;base64,'.base64_encode((string) file_get_contents(resource_path('demo/recap.webp')));
        $size = (int) filesize(resource_path('demo/recap.mp4'));
        foreach ($chosen as $i => $session) {
            $recap = SessionRecap::query()->create([
                'class_session_id' => $session->id,
                'user_id' => $session->danceClass->teachers->first()?->id,
                'state' => SessionRecap::READY,
                'file' => RecapFiles::DEMO,
                'size' => $size,
                'received' => $size,
                'duration_seconds' => 8,
                'note' => self::NOTES[$i % count(self::NOTES)],
                'published_at' => $session->ends_at->addMinutes(20)->min($now),
            ]);
            RecapPoster::query()->create(['session_recap_id' => $recap->id, 'image' => $still, 'fingerprint' => DataImage::fingerprint($still)]);
        }

        foreach ($held->whereNotIn('id', $chosen->pluck('id'))->values()->filter(fn (ClassSession $s, int $i) => $i % 2 === 0)->values() as $i => $session) {
            SessionRecap::query()->create([
                'class_session_id' => $session->id,
                'user_id' => $session->danceClass->teachers->first()?->id,
                'state' => SessionRecap::READY,
                'size' => 0,
                'note' => self::ONLY_NOTES[$i % count(self::ONLY_NOTES)],
                'published_at' => $session->ends_at->addMinutes(20)->min($now),
            ]);
        }

        $wasOff = ! Setting::current()->recaps_enabled;
        Setting::current()->update(['recaps_enabled' => true]);

        return $wasOff;
    }
}
