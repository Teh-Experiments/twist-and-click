<x-mail::message>
# {{ __('mail.covering_title') }}

{{ __('mail.covering_body', ['role' => $roleName, 'class' => $class, 'when' => $when, 'room' => $room]) }}

{{ __('mail.covering_cannot') }}

<x-mail::button :url="$url">
{{ __('mail.open_app') }}
</x-mail::button>

{{ $school }}
</x-mail::message>
