<x-mail::message>
# {{ __('mail.moved_to_title') }}

{{ __('mail.moved_to_body', ['old' => $old, 'class' => $class]) }}

@foreach ($lines as $label => $text)
**{{ __($label) }}** {{ $text }}

@endforeach
{{ __('mail.moved_to_wrong') }}

<x-mail::button :url="$url">
{{ __('mail.open_app') }}
</x-mail::button>

{{ $school }}
</x-mail::message>
