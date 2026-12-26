<x-mail::message>
# {{ trans_choice('mail.back_on_title', count($classes)) }}

@if (count($classes) === 1)
{{ __($teaching ? 'mail.back_on_body_teacher' : 'mail.back_on_body', $classes[0]) }}
@else
{{ __('mail.back_on_body_many') }}

@foreach ($classes as $c)
- **{{ $c['class'] }}**: {{ $c['when'] }}
@endforeach
@if ($more)

{{ trans_choice('mail.holiday_more', $more, ['n' => $more]) }}
@endif
@endif

@if ($noteText)
{{-- Not in a panel: a panel's text is read as Markdown more than once, which undoes the escaping. --}}
*{{ __('mail.cancelled_note') }}* {{ $noteText }}
@endif

<x-mail::button :url="$url">
{{ __('mail.open_app') }}
</x-mail::button>

{{ $school }}
</x-mail::message>
