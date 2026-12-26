<x-mail::message>
# {{ __('mail.two_factor_blocked_title') }}

{{ __('mail.two_factor_blocked_body', ['school' => $school, 'ip' => $from]) }}

{{ __('mail.two_factor_blocked_not_you') }}

<x-mail::button :url="$url">
{{ __('mail.open_app') }}
</x-mail::button>

{{ $school }}
</x-mail::message>
