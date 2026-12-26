<?php

namespace App\Support\Skins;

use RuntimeException;

/** Why a skin cannot be used, in the reader's language: shown to the manager as it is. */
class SkinProblem extends RuntimeException
{
    /** @param  array<string, string|int>  $with */
    public static function because(string $key, array $with = []): self
    {
        return new self(__("skins.$key", $with));
    }
}
