<x-mail::message>
# {{ __('mail.place_given_title') }}

{{ __('mail.place_given_body', ['class' => $class]) }}

@foreach ($lines as $label => $text)
**{{ __($label) }}** {{ $text }}

@endforeach
{{ __('mail.place_given_wrong') }}

<x-mail::button :url="$url">
{{ __('mail.open_app') }}
</x-mail::button>

{{ $school }}
</x-mail::message>
