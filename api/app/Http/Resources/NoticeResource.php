<?php

namespace App\Http\Resources;

use App\Models\Notice;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * Something the reader was told: "lines" is a list the body leads to, "note"
 * what someone at the school wrote, "path" the page of the app it is about.
 *
 * @mixin Notice
 */
class NoticeResource extends JsonResource
{
    /** @return array{id: int, group: string, title: string, body: string, lines: list<string>, note: string|null, path: string, at: string} */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'group' => $this->group->value,
            'title' => $this->title,
            'body' => $this->body,
            /** @var list<string> */
            'lines' => array_values($this->lines ?? []),
            'note' => $this->note,
            'path' => $this->path,
            'at' => $this->available_at->toIso8601ZuluString(),
        ];
    }
}
