<?php

namespace App\Rules;

use App\Support\System\DataImage;
use Closure;
use Illuminate\Contracts\Validation\ValidationRule;

/**
 * A picture in a data URL that is what it says: any other file renamed to
 * .png would be saved, and shown to everyone as a broken picture. Goes after
 * DataImage::RULE, which says which types there are.
 */
class ReadableImage implements ValidationRule
{
    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        $image = is_string($value) ? DataImage::decode($value) : null;
        // It warns about a file that ends too soon.
        $read = $image === null ? false : @getimagesizefromstring($image['bytes']);
        if ($image === null || $read === false || $read['mime'] !== $image['type']) {
            $fail('validation.image')->translate();
        }
    }
}
