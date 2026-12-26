<x-mail::message>
# {{ $what }}

@if ($whom)
{{ $whom }}

@endif
{{ __('mail.security_who', ['by' => $who, 'at' => $when, 'ip' => $from]) }}

{{ __('mail.security_not_you') }}

{{ $school }}
</x-mail::message>
