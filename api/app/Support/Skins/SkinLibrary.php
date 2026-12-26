<?php

namespace App\Support\Skins;

use Illuminate\Support\Facades\File;
use Illuminate\Support\Str;

/**
 * The skins this install has, one folder each: those that come with the app
 * (api/resources/skins, replaced by updates) and the school's own
 * (config dance.skins_path, which updates leave alone), added from
 * Settings > Appearance or by copying the folder there. The school's copy
 * wins when both have the same id.
 */
class SkinLibrary
{
    /** The skin with this id; null for the app's own look and for one that is missing or broken. */
    public function find(?string $id): ?Skin
    {
        if ($id === null || ! preg_match(SkinManifest::ID, $id)) {
            return null;
        }
        foreach ([$this->own() => false, $this->shipped() => true] as $folder => $shipped) {
            if (is_dir("$folder/$id")) {
                try {
                    return Skin::read("$folder/$id", $shipped);
                } catch (SkinProblem) {
                    // The next one may do; Settings > Appearance says what is wrong with this one.
                }
            }
        }

        return null;
    }

    /** The id the app wears for a saved choice: the default look when that skin is not here any more. */
    public function worn(?string $id): string
    {
        return $this->find($id)->manifest->id ?? SkinManifest::DEFAULT;
    }

    /** @return list<Skin> by name */
    public function all(): array
    {
        $ids = [];
        foreach ([$this->shipped(), $this->own()] as $folder) {
            $ids = [...$ids, ...$this->folders($folder)];
        }

        return collect($ids)->unique()->map(fn (string $id) => $this->find($id))->filter()
            ->sortBy(fn (Skin $skin) => Str::lower($skin->manifest->name))->values()->all();
    }

    /** @return list<array{folder: string, problem: string}> the school's folders that cannot be used, and why */
    public function problems(): array
    {
        $problems = [];
        foreach ($this->folders($this->own()) as $folder) {
            try {
                Skin::read($this->own()."/$folder");
            } catch (SkinProblem $e) {
                $problems[] = ['folder' => $folder, 'problem' => $e->getMessage()];
            }
        }

        return $problems;
    }

    /**
     * Adds the skin in a ZIP, or replaces the school's copy of it.
     *
     * @throws SkinProblem
     */
    public function import(string $zip): Skin
    {
        ['manifest' => $manifest, 'files' => $files] = SkinZip::read($zip);
        $target = $this->own().'/'.$manifest->id;
        // Written beside it first, so a full disk never leaves half a skin. The
        // dot keeps it out of the list.
        $new = $this->own().'/.new-'.Str::lower(Str::random(12));
        $old = "$new-old";
        try {
            $written = @mkdir("$new/".Skin::FONTS, 0775, true);
            foreach ($files as $name => $bytes) {
                $written = $written && @file_put_contents("$new/$name", $bytes) === strlen($bytes);
            }
            if (! $written || (is_dir($target) && ! @rename($target, $old)) || ! @rename($new, $target)) {
                throw SkinProblem::because('not_writable');
            }
        } finally {
            if (is_dir($old) && ! is_dir($target)) {
                @rename($old, $target);
            }
            File::deleteDirectory($new);
            File::deleteDirectory($old);
        }
        clearstatcache();

        return Skin::read($target);
    }

    /** Removes one of the school's skins; false when there is none with this id. */
    public function remove(string $id): bool
    {
        return preg_match(SkinManifest::ID, $id) === 1
            && is_dir($this->own()."/$id")
            && File::deleteDirectory($this->own()."/$id");
    }

    /** @return list<string> */
    private function folders(string $in): array
    {
        return array_map(basename(...), glob("$in/*", GLOB_ONLYDIR) ?: []);
    }

    private function shipped(): string
    {
        return resource_path('skins');
    }

    private function own(): string
    {
        return (string) config('dance.skins_path');
    }
}
