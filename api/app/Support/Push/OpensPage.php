<?php

namespace App\Support\Push;

/** News whose page depends on who gets it, such as a class only some of them can open. */
trait OpensPage
{
    /** Has a default outside the constructor, for news that was waiting since before there was one. */
    public ?string $page = null;

    public function opening(string $page): static
    {
        $this->page = $page;

        return $this;
    }
}
