<x-mail::message>
# {{ __('mail.cancelled_title') }}

{{ __($teaching ? 'mail.cancelled_body_teacher' : 'mail.cancelled_body', ['class' => $class, 'when' => $when, 'room' => $room]) }}

@if ($noteText)
{{-- Not in a panel: a panel's text is read as Markdown more than once, which undoes the escaping. --}}
*{{ __('mail.cancelled_note') }}* {{ $noteText }}
@endif

<x-mail::button :url="$url">
{{ __('mail.open_app') }}
</x-mail::button>

{{ $school }}
</x-mail::message>
