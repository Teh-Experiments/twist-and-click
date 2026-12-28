<x-mail::message>
# {{ $title }}

{{ $body }}

{{ $next }}

<x-mail::button :url="$url">
{{ __('mail.open_app') }}
</x-mail::button>

<small>{{ __('mail.partner_why') }}</small>

{{ $school }}
</x-mail::message>
