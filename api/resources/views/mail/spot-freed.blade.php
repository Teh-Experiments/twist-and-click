<x-mail::message>
# {{ $title }}

{{ __($body, ['class' => $class, 'when' => $when]) }}

{{ __('mail.spot_freed_wrong') }}

<x-mail::button :url="$url">
{{ __('mail.open_app') }}
</x-mail::button>

{{ $school }}
</x-mail::message>
