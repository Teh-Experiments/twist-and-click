<x-mail::message>
# {{ $title }}

{{ $body }}

@foreach ($lines as $label => $text)
**{{ __($label) }}** {{ $text }}

@endforeach
<x-mail::button :url="$url">
{{ __('mail.open_app') }}
</x-mail::button>

{{ $school }}
</x-mail::message>
