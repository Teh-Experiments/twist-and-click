<x-mail::message>
# {{ __('system.test_email_title') }}

{{ __('system.test_email_body', ['school' => $school]) }}

{{ $school }}
</x-mail::message>
