<x-mail::message>
# {{ $title }}

{{ $body }}

@foreach ($lines as $label => $text)
**{{ __($label) }}** {{ $text }}

@endforeach
@if ($after)
{{ $after }}
@endif

<x-mail::button :url="$url">
{{ __('mail.open_app') }}
</x-mail::button>

<small>{{ __('mail.partner_why') }}</small>

{{ $school }}
</x-mail::message>
