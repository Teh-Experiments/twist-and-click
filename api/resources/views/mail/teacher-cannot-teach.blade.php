<x-mail::message>
# {{ $title }}

{{ $body }}

@if ($noteText)
{{-- Not in a panel: a panel's text is read as Markdown more than once, which undoes the escaping. --}}
*{{ __('mail.teacher_note') }}* {{ $noteText }}

@endif
@if ($after)
{{ $after }}
@endif

<x-mail::button :url="$url">
{{ __('mail.open_app') }}
</x-mail::button>

{{ $school }}
</x-mail::message>
