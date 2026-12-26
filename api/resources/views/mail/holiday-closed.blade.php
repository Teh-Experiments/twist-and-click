<x-mail::message>
# {{ __('mail.holiday_title') }}

{{ __('mail.holiday_body', ['holiday' => $name, 'dates' => $dates]) }}

@foreach ($classes as $c)
- **{{ $c['class'] }}**: {{ $c['when'] }}
@endforeach
@if ($more)

{{ trans_choice('mail.holiday_more', $more, ['n' => $more]) }}
@endif

<x-mail::button :url="$url">
{{ __('mail.open_app') }}
</x-mail::button>

{{ $school }}
</x-mail::message>
