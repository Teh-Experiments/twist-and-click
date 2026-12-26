<?php

namespace App\Support\Mail;

/** Asks the hosting's own name server for a domain's text records. */
class DnsRecords
{
    /** @return list<string>|null null when there was no answer, or the hosting does not let PHP ask */
    public function txt(string $name): ?array
    {
        if (! function_exists('dns_get_record')) {
            return null;
        }
        $records = @dns_get_record($name, DNS_TXT);

        return $records === false ? null : array_values(array_filter(array_column($records, 'txt'), is_string(...)));
    }

    /** Whether the name server knows the domain at all: some, cut off from the internet, answer that nothing exists. */
    public function knows(string $domain): bool
    {
        return checkdnsrr($domain, 'NS') || checkdnsrr($domain, 'MX') || checkdnsrr($domain, 'A');
    }
}
