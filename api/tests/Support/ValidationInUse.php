<?php

namespace Tests\Support;

use FilesystemIterator;
use Illuminate\Support\Str;
use PhpToken;
use RecursiveDirectoryIterator;
use RecursiveIteratorIterator;

/**
 * The validation rules and field names the app uses, read from its source:
 * a rule is a text such as 'max:120' or a call such as Rule::enum(), and a
 * field is the key of a list of rules ('phone' => ['nullable', 'max:40']).
 */
final class ValidationInUse
{
    /** Rules that never fail by themselves, so Laravel has no message for them. */
    private const SILENT = ['sometimes', 'nullable', 'bail', 'exclude_if', 'exclude_unless'];

    /** @var array<string, true> */
    private array $rules = [];

    /** @var array<string, true> */
    private array $fields = [];

    /** @param  list<string>  $known  the rules Laravel has a message for */
    public function __construct(private readonly array $known)
    {
        $files = new RecursiveIteratorIterator(new RecursiveDirectoryIterator(app_path(), FilesystemIterator::SKIP_DOTS));
        foreach ($files as $file) {
            $code = (string) file_get_contents($file->getPathname());
            if (preg_match('/->validate\(|Validator::make\(|function rules\(/', $code)) {
                $this->read(array_values(array_filter(PhpToken::tokenize($code), fn (PhpToken $t) => ! $t->isIgnorable())));
            }
        }
    }

    /** @return list<string> */
    public function rules(): array
    {
        return array_keys($this->rules);
    }

    /** @return list<string> */
    public function fields(): array
    {
        return array_keys($this->fields);
    }

    /** @param  list<PhpToken>  $tokens */
    private function read(array $tokens): void
    {
        foreach ($tokens as $i => $token) {
            $next = $tokens[$i + 1] ?? null;
            if ($token->text === 'Rule' && $next?->text === '::') {
                $this->rules[Str::snake($tokens[$i + 2]->text)] = true;
            }
            if (! $token->is(T_CONSTANT_ENCAPSED_STRING)) {
                continue;
            }
            if ($next?->is(T_DOUBLE_ARROW) && $this->isRuleList(array_slice($tokens, $i + 2, 3))) {
                $this->fields[trim($token->text, '\'"')] = true;
            } elseif (! $next?->is(T_DOUBLE_ARROW) && $this->isRule($token)) {
                $this->rules[$this->name($token)] = true;
            }
        }
        $this->rules = array_intersect_key($this->rules, array_flip($this->known));
    }

    /** @param  list<PhpToken>  $value  how it starts: a list with a rule first, not ['url' => ...] */
    private function isRuleList(array $value): bool
    {
        return $value[0]->text === '[' && $this->isRule($value[1]) && ! $value[2]->is(T_DOUBLE_ARROW);
    }

    private function isRule(PhpToken $token): bool
    {
        return $token->text === 'Rule' || in_array($this->name($token), [...$this->known, ...self::SILENT], true);
    }

    /** 'max:120' is the rule "max". */
    private function name(PhpToken $token): string
    {
        return Str::before(trim($token->text, '\'"'), ':');
    }
}
