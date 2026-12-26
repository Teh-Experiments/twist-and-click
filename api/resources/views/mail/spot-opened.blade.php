<x-mail::message>
# {{ __('mail.spot_title') }}

{{ __('mail.spot_body', ['role' => $roleName, 'class' => $class, 'when' => $when, 'room' => $room]) }}

{{ __('mail.spot_first_come') }}

<x-mail::button :url="$url">
{{ __('mail.spot_action') }}
</x-mail::button>

<small>{{ __('mail.spot_why') }}</small>

{{ $school }}
</x-mail::message>
