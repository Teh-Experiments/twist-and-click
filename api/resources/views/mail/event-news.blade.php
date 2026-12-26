<x-mail::message>
# {{ $title }}

**{{ $name }}**@if ($tagline) · {{ $tagline }}@endif


@if ($undated)
{{ __('mail.event_undated_text') }}

@endif
@foreach ($dates as $date)
- {{ $date }}
@endforeach
@if ($place)

{{ __('mail.event_place') }} {{ $place }}
@endif
@if ($price)

{{ __('mail.event_price') }} {{ $price }}
@endif

<x-mail::button :url="$url">
{{ __('mail.event_action') }}
</x-mail::button>

{{ __('mail.event_why') }}

{{ $school }}
</x-mail::message>
