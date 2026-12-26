<?php

namespace App\Support\Mail;

use Illuminate\Support\Str;

/**
 * Whether the domain the school's emails come from says that they are
 * genuine: SPF (which servers may send for it) and DKIM (a signature). Gmail
 * and others refuse emails with neither, or put them in spam.
 */
class SenderDomain
{
    public const BOTH = 'both';

    /** The address is Gmail's, Outlook's... and so is the server: they look after it. */
    public const PROVIDER = 'provider';

    public const ONLY_SPF = 'only_spf';

    public const ONLY_DKIM = 'only_dkim';

    public const NONE = 'none';

    /** Two SPF records count as none. */
    public const TWO_SPF = 'two_spf';

    /** A Gmail, Outlook... address sent through someone else's server. */
    public const BORROWED = 'borrowed';

    public const NO_ANSWER = 'no_answer';

    /** Free mailboxes: their domains, and the servers that may send for them. */
    private const FREE = [
        '(gmail|googlemail)\.com' => 'gmail\.com|google\.com',
        '(outlook|hotmail|live|msn)\.(com?\.)?[a-z]{2,3}' => 'outlook\.com|office365\.com',
        '(yahoo|ymail)\.(com?\.)?[a-z]{2,3}' => 'yahoo\.com',
        '(icloud|me|mac)\.com' => 'mail\.me\.com',
        'gmx\.[a-z]{2,3}' => 'gmx\.[a-z]{2,3}',
        'web\.de' => 'web\.de',
    ];

    /**
     * A DKIM record lives under a name each provider chooses, and nothing
     * lists them: these are the usual ones (cPanel and Plesk, Google,
     * Microsoft, IONOS, Hostinger, Brevo, SendGrid, Mailchimp, Zoho, Fastmail,
     * Proton, iCloud).
     */
    private const DKIM_NAMES = [
        'default', 'google', 'selector1', 'selector2', 's1-ionos', 's2-ionos', 's42582890',
        'hostingermail-a', 'hostingermail-b', 'hostingermail-c', 'brevo1', 'brevo2', 'mail', 'dkim',
        's1', 's2', 'k1', 'k2', 'k3', 'zoho', 'zmail', 'fm1', 'protonmail', 'sig1',
    ];

    /** With a name server that hardly answers, the page does not wait for every name. */
    private const SECONDS = 6;

    public function __construct(private readonly DnsRecords $dns) {}

    /** The part after the @ of the address emails come from; null when none leave the server. */
    public function domain(): ?string
    {
        if (! SchoolMail::configured()) {
            return null;
        }
        $domain = Str::lower(trim(Str::afterLast((string) config('mail.from.address'), '@')));

        return str_contains($domain, '.') ? $domain : null;
    }

    /** One of the constants above. */
    public function check(): string
    {
        $domain = (string) $this->domain();
        $own = $this->freeMailbox($domain);
        if ($own !== null) {
            return $own ? self::PROVIDER : self::BORROWED;
        }

        $name = function_exists('idn_to_ascii') ? (idn_to_ascii($domain) ?: $domain) : $domain;
        $started = microtime(true);
        $texts = $this->dns->txt($name);
        if ($texts === null) {
            return self::NO_ANSWER;
        }
        $spf = count(array_filter($texts, fn (string $t) => preg_match('/^v=spf1(\s|$)/i', $t) === 1));
        if ($spf > 1) {
            return self::TWO_SPF;
        }
        $dkim = $this->hasDkim($name, $started);

        return match (true) {
            $dkim === true => $spf ? self::BOTH : self::ONLY_DKIM,
            $spf === 1 => self::ONLY_SPF,
            default => $dkim === null || ! $this->dns->knows($name) ? self::NO_ANSWER : self::NONE,
        };
    }

    /** For a free mailbox, whether the server is its own; null for any other domain. */
    private function freeMailbox(string $domain): ?bool
    {
        foreach (self::FREE as $domains => $servers) {
            if (preg_match('/^('.$domains.')$/', $domain) === 1) {
                return preg_match('/(^|\.)('.$servers.')$/', Str::lower((string) config('mail.mailers.smtp.host'))) === 1;
            }
        }

        return null;
    }

    /** Null when the name server stopped answering before one was found. */
    private function hasDkim(string $domain, float $started): ?bool
    {
        foreach (self::DKIM_NAMES as $name) {
            $texts = microtime(true) - $started > self::SECONDS ? null : $this->dns->txt($name.'._domainkey.'.$domain);
            if ($texts === null) {
                return null;
            }
            // An empty "p=" is a key taken back.
            if (preg_grep('~(^|;)\s*p=\s*[a-z0-9+/]~i', $texts)) {
                return true;
            }
        }

        return false;
    }
}
