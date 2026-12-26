<x-mail::message>
# {{ $title }}

{{ __('mail.pause_spots_body') }}

@foreach ($classes as $c)
- **{{ $c['class'] }}**: {{ $c['when'] }}
@endforeach

{{ __('mail.pause_spots_coming') }}

<x-mail::button :url="$url">
{{ __('mail.open_app') }}
</x-mail::button>

{{ $school }}
</x-mail::message>
