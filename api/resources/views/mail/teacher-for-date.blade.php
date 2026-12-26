<x-mail::message>
# {{ $title }}

{{ $body }}

@if ($names)
{{ __('mail.not_teaching_who', ['names' => $names]) }}

@endif
@if ($noteText)
{{-- Not in a panel: a panel's text is read as Markdown more than once, which undoes the escaping. --}}
*{{ __('mail.cancelled_note') }}* {{ $noteText }}

@endif
@if ($after)
{{ $after }}
@endif

<x-mail::button :url="$url">
{{ __('mail.open_app') }}
</x-mail::button>

{{ $school }}
</x-mail::message>
