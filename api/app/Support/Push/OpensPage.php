<?php

namespace App\Support\Push;

/** News whose page depends on who gets it, such as a class only some of them can open. */
trait OpensPage
{
    /** Where its button and its notification go: their own home, unless opening() says a page. */
    public string $page = '';

    public function opening(string $page): static
    {
        $this->page = $page;

        return $this;
    }
}
