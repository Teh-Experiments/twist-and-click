<x-mail::message>
# {{ __('mail.email_changed_title') }}

{{ __('mail.email_changed_body', ['school' => $school, 'email' => $masked]) }}

{{ __('mail.email_changed_not_you') }}

{{ $school }}
</x-mail::message>
