<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;

/**
 * Emails that wait in the outbox are now encrypted with the app's key: a
 * password or invitation email carries its link. The ones written by earlier
 * versions, still waiting or failed, are encrypted here.
 */
return new class extends Migration
{
    public function up(): void
    {
        $this->each(function (stdClass $row) {
            // PHP's own format for an object: what earlier versions stored as it was.
            if (str_starts_with($row->payload, 'O:')) {
                DB::table('outbox_messages')->where('id', $row->id)->update(['payload' => Crypt::encryptString($row->payload)]);
            }
        });
    }

    public function down(): void
    {
        $this->each(function (stdClass $row) {
            if (! str_starts_with($row->payload, 'O:')) {
                $plain = rescue(fn () => Crypt::decryptString($row->payload), '', false);
                DB::table('outbox_messages')->where('id', $row->id)->update(['payload' => $plain]);
            }
        });
    }

    /** @param  Closure(stdClass): void  $change */
    private function each(Closure $change): void
    {
        DB::table('outbox_messages')->where('payload', '!=', '')->select(['id', 'payload'])
            ->chunkById(100, fn ($rows) => $rows->each($change));
    }
};
