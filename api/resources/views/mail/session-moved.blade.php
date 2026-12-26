<x-mail::message>
# {{ __('mail.moved_title') }}

{{ __('mail.moved_body', ['class' => $class, 'date' => $date]) }}

{{ __('mail.schedule_before') }} {{ $old }}

**{{ __('mail.schedule_now') }}** {{ $new }}

@if ($noteText)
{{-- Not in a panel: a panel's text is read as Markdown more than once, which undoes the escaping. --}}
*{{ __('mail.cancelled_note') }}* {{ $noteText }}
@endif

<x-mail::button :url="$url">
{{ __('mail.open_app') }}
</x-mail::button>

{{ $school }}
</x-mail::message>
