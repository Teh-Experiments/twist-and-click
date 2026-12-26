<x-mail::message>
# {{ __($old ? 'mail.schedule_title' : 'mail.schedule_title_start') }}

{{ __($old ? 'mail.schedule_body' : 'mail.schedule_body_start', ['class' => $name, 'date' => $date]) }}

@if ($old)
{{ __('mail.schedule_before') }} {{ $old }}

@endif
**{{ __($old ? 'mail.schedule_now' : 'mail.schedule_when') }}** {{ $new }}

@if ($gone)
{{ $gone }}

@endif
@if ($moved)
{{ __('mail.schedule_notices') }}
@endif

<x-mail::button :url="$url">
{{ __('mail.open_app') }}
</x-mail::button>

{{ $school }}
</x-mail::message>
