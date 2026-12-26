<?php

namespace App\Http\Resources;

use App\Models\PushDevice;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * A device in its owner's list. Never its address or keys, with which anyone could write to it.
 *
 * @mixin PushDevice
 */
class PushDeviceResource extends JsonResource
{
    /** @return array{id: int, name: string, added_at: string|null} */
    public function toArray(Request $request): array
    {
        return ['id' => $this->id, 'name' => $this->name, 'added_at' => $this->created_at?->toIso8601ZuluString()];
    }
}
