<?php

namespace Tests\Feature;

use App\Models\Setting;
use App\Models\User;
use App\Support\Mail\SchoolMail;
use App\Support\Skins\SkinManifest;
use App\Support\System\Languages;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Arr;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\Support\ValidationInUse;
use Tests\TestCase;

class LanguagesTest extends TestCase
{
    use RefreshDatabase;

    /** @return array<string, array{string}> */
    public static function translated(): array
    {
        $codes = array_diff(Languages::ALL, ['en']);

        return array_combine($codes, array_map(fn (string $code) => [$code], $codes));
    }

    /** @return array<string, array{string}> */
    public static function spoken(): array
    {
        return self::translated() + ['en' => ['en']];
    }

    /** Validation has its own test. */
    #[DataProvider('translated')]
    public function test_every_message_of_the_app_is_translated(string $lang): void
    {
        foreach (glob(lang_path('en/*.php')) ?: [] as $file) {
            $name = basename($file);
            if ($name === 'validation.php') {
                continue;
            }
            $english = Arr::dot(require $file);
            $other = Arr::dot(require lang_path("$lang/$name"));
            $this->assertEqualsCanonicalizing(array_keys($english), array_keys($other), "$lang/$name");
            foreach ($english as $key => $text) {
                $this->assertSame($this->values($text), $this->values($other[$key]), "$lang/$name: $key");
                $this->assertSame(substr_count($text, '|'), substr_count($other[$key], '|'), "$lang/$name: $key");
            }
        }
    }

    #[DataProvider('translated')]
    public function test_the_same_validation_messages_are_translated(string $lang): void
    {
        $keys = fn (string $code) => array_keys(Arr::dot(require lang_path("$code/validation.php")));

        $this->assertEqualsCanonicalizing($keys('es'), $keys($lang));
        $this->assertSame(
            array_keys((array) json_decode((string) file_get_contents(lang_path('es.json')), true)),
            array_keys((array) json_decode((string) file_get_contents(lang_path("$lang.json")), true)),
        );
    }

    /**
     * A rule without its text is answered in English, and a field without its
     * name in code ("db.host"), so all of them are looked up in the code.
     */
    #[DataProvider('spoken')]
    public function test_every_validation_rule_and_field_in_use_has_its_text(string $lang): void
    {
        $english = require lang_path('en/validation.php');
        $other = require lang_path("$lang/validation.php");
        $inUse = new ValidationInUse(array_values(array_diff(array_keys($english), ['custom', 'attributes'])));
        // Read from the code, so check that something was found: a plain rule, a call and nested fields.
        $this->assertEmpty(array_diff(['required', 'max', 'enum', 'not_regex'], $inUse->rules()));
        $this->assertEmpty(array_diff(['contact_phone', 'options.*.price', 'db.host', 'price_unit'], $inUse->fields()));

        $texts = Arr::dot(Arr::only($english, [...$inUse->rules(), 'uploaded']));
        $this->assertSame([], array_values(array_diff(array_keys($texts), array_keys(Arr::dot($other)))), "$lang: rules without a text");
        foreach ($texts as $key => $text) {
            $this->assertSame([], array_diff($this->values(Arr::get($other, $key)), [...$this->values($text), ':attribute']), "$lang: $key");
        }
        $this->assertSame([], array_values(array_diff($inUse->fields(), array_keys($other['attributes']))), "$lang: fields without a name");
    }

    public function test_the_api_answers_and_saves_profiles_in_french_and_german(): void
    {
        Setting::query()->create(['school_name' => 'Swing', 'timezone' => 'Europe/Paris', 'locale' => 'fr']);
        $wrong = ['email' => 'nobody@example.com', 'password' => 'wrong'];

        $this->withHeader('Accept-Language', 'fr')->postJson('/api/auth/login', $wrong)
            ->assertJsonValidationErrors(['email' => 'L\'e-mail ou le mot de passe est incorrect.']);
        $this->withHeader('Accept-Language', 'de')->postJson('/api/auth/login', $wrong)
            ->assertJsonValidationErrors(['email' => 'E-Mail-Adresse oder Passwort ist falsch.']);

        $student = User::factory()->create();
        $profile = ['name' => $student->name, 'email' => $student->email];
        $this->actingAs($student)->putJson('/api/profile', $profile + ['locale' => 'de'])->assertOk();
        $this->assertSame('de', $student->refresh()->locale);
        $this->putJson('/api/profile', $profile + ['locale' => 'pt'])->assertJsonValidationErrors('locale');
    }

    public function test_emails_write_dates_as_each_language_does(): void
    {
        $this->assertSame('mardi 12 janvier', SchoolMail::day('2027-01-12', 'fr'));
        $this->assertSame('1er février 2027', SchoolMail::day('2027-02-01', 'fr', 'D MMMM YYYY'));
        $this->assertSame('Dienstag, 12. Januar', SchoolMail::day('2027-01-12', 'de'));
        $this->assertSame('1. Februar 2027', SchoolMail::day('2027-02-01', 'de', 'D MMMM YYYY'));
    }

    public function test_a_skin_can_describe_itself_in_every_language(): void
    {
        $description = ['es' => 'Verde.', 'en' => 'Green.', 'fr' => 'Vert.', 'de' => 'Grün.'];
        $json = (string) json_encode(['format' => 1, 'id' => 'green', 'name' => 'Green', 'description' => $description]);

        $this->assertSame($description, SkinManifest::parse($json)->description);
    }

    /** @return list<string> the ":name" values a message fills in */
    private function values(string $text): array
    {
        preg_match_all('/(?<!\w):[a-z]+/', $text, $found);
        $values = array_values(array_unique($found[0]));
        sort($values);

        return $values;
    }
}
