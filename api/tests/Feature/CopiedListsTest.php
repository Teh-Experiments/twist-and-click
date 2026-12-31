<?php

namespace Tests\Feature;

use App\Enums\EventKind;
use App\Enums\EventLinkLabel;
use App\Enums\EventState;
use App\Enums\PriceUnit;
use App\Enums\TermPeriod;
use App\Models\OutboxMessage;
use App\Models\SchoolBadge;
use App\Rules\ShortRange;
use App\Support\Achievements\Badge;
use App\Support\Achievements\Catalogue;
use App\Support\Recaps\RecapChanges;
use App\Support\Recaps\RecapUploads;
use App\Support\System\Installer;
use BackedEnum;
use Illuminate\Support\Arr;
use PHPUnit\Framework\Attributes\DataProvider;
use Symfony\Component\Finder\Finder;
use Tests\TestCase;

/**
 * Some lists and limits are written twice: here in the API, and in the web
 * app, which has a text or a picture for each of them or stops people before
 * they send too much. Adding something on one side only leaves a bare key on
 * someone's screen; this notices. (That every language has the same texts is
 * checked by the web app's own tests.)
 */
class CopiedListsTest extends TestCase
{
    /** The web app has exactly one text for each of these. */
    public function test_everything_the_api_names_has_its_text(): void
    {
        $values = fn (string $enum) => array_map(fn (BackedEnum $case) => $case->value, $enum::cases());
        $lists = [
            'settings.activity.action' => $this->written('/Audit::record\(([^;]*?)(?:,|\)?;)/'),
            'settings.outbox.state' => [OutboxMessage::WAITING, OutboxMessage::SENT, OutboxMessage::FAILED, OutboxMessage::EXPIRED],
            'settings.backups.reason' => $this->written('/backups->create\(([^;]*?)\)/'),
            'badges.names' => array_map(fn (Badge $b) => $b->key, Catalogue::all()),
            'badges.how' => array_map(fn (Badge $b) => $b->key, Catalogue::all()),
            'badges.families' => Catalogue::FAMILIES,
            'settings.families' => Catalogue::FAMILIES,
            'badges.icons' => SchoolBadge::ICONS,
            'badges.tones' => SchoolBadge::TONES,
            'events.kinds' => $values(EventKind::class),
            'events.states' => $values(EventState::class),
            'events.link' => $values(EventLinkLabel::class),
            'setup.term.periods' => $values(TermPeriod::class),
            'setup.term.units' => $values(PriceUnit::class),
        ];
        foreach ($lists as $key => $names) {
            $this->assertEqualsCanonicalizing(array_values(array_unique($names)), array_keys($this->texts($key)), $key);
        }
    }

    /** The web app has a text for each of these, among others. */
    public function test_the_system_page_and_the_installer_can_name_every_check(): void
    {
        $checks = $this->written('/->check\((\'\w+\')/', 'Support/System/HealthCheck.php');
        $this->assertGreaterThan(8, count($checks));
        $this->assertSame([], array_diff($checks, array_keys($this->texts('settings.health'))));
        // The address is only asked for once the app has one.
        $needs = [...array_column(app(Installer::class)->requirements(), 'key'), 'private'];
        $this->assertSame([], array_diff($needs, array_keys($this->texts('install.req'))));
    }

    public function test_every_badge_has_its_picture_and_every_family_its_colour(): void
    {
        $file = 'shared/achievements/badge.utils.ts';
        $this->assertEqualsCanonicalizing(array_map(fn (Badge $b) => $b->key, Catalogue::all()), $this->keysOf('BADGE_ICON', $file));
        $this->assertEqualsCanonicalizing(SchoolBadge::ICONS, $this->keysOf('SCHOOL_ICON', $file));
        // Settings and the badge wall show the families in this order.
        $this->assertSame(Catalogue::FAMILIES, $this->keysOf('FAMILY_TONE', $file));
    }

    /** @return array<string, array{int|string, string, string}> what the API allows (or the file whose rule says so), and the web app's own limit */
    public static function limits(): array
    {
        return [
            'days away at once' => [ShortRange::DAYS, 'MAX_DAYS', 'pages/student/away/away.utils.ts'],
            'seconds of a recap' => [RecapUploads::MAX_SECONDS, 'MAX_SECONDS', 'shared/recaps/recap-video.service.ts'],
            'size of a recap' => [RecapUploads::MAX_BYTES, 'MAX_BYTES', 'shared/recaps/recap-video.service.ts'],
            'letters of the notes of a class' => [RecapChanges::MAX_NOTE, 'MAX_NOTE', 'shared/recaps/recap.utils.ts'],
            'pinned badges' => ['Http/Controllers/Student/AchievementController.php#pinned', 'MAX_PINNED', 'shared/achievements/badge-wall/badge-wall.component.ts'],
        ];
    }

    #[DataProvider('limits')]
    public function test_both_sides_have_the_same_limit(int|string $api, string $name, string $file): void
    {
        $this->assertSame(is_int($api) ? $api : $this->rule($api), $this->number($name, $file));
    }

    public function test_the_pictures_the_browser_shrinks_fit(): void
    {
        $this->assertLessThanOrEqual($this->rule('Support/Events/EventWriter.php#poster'),
            $this->maxChars('pages/manager/events/event-edit/event-poster-input/poster.config.ts'));
        $this->assertLessThanOrEqual($this->rule('Http/Controllers/Manager/SettingsController.php#logo'),
            $this->maxChars('pages/manager/settings/appearance-tab/logo.config.ts'));
        $this->assertLessThanOrEqual($this->rule('Support/Events/EventWriter.php#dates'),
            $this->number('MAX_REPEATS', 'pages/manager/events/event-edit/repeat.utils.ts'));
    }

    /** @return list<string> the names written as 'like_this' inside what the pattern finds in the API's code */
    private function written(string $pattern, string $only = '*.php'): array
    {
        $names = [];
        foreach (Finder::create()->files()->in(app_path())->path($only === '*.php' ? '' : $only)->name('*.php') as $file) {
            preg_match_all($pattern, $file->getContents(), $calls);
            preg_match_all("/'([a-z_]+)'/", implode("\n", $calls[1]), $found);
            array_push($names, ...$found[1]);
        }

        return array_values(array_unique($names));
    }

    /** @return array<string, mixed> the web app's texts under a key */
    private function texts(string $key): array
    {
        return Arr::get(json_decode((string) file_get_contents(base_path('../web/public/i18n/en.json')), true, flags: JSON_THROW_ON_ERROR), $key);
    }

    private function web(string $file): string
    {
        return (string) file_get_contents(base_path('../web/src/app/'.$file));
    }

    /** @return list<string> the keys of an object the web app has in a constant */
    private function keysOf(string $constant, string $file): array
    {
        $this->assertSame(1, preg_match("/const $constant\\b[^=]*= \\{(.*?)\\n\\}/s", $this->web($file), $object), $constant);
        preg_match_all("/^ {2}'?([\\w-]+)'?:/m", $object[1], $keys);

        return $keys[1];
    }

    private function number(string $constant, string $file): int
    {
        $this->assertSame(1, preg_match("/const $constant = ([\\d_]+);/", $this->web($file), $found), $constant);

        return (int) str_replace('_', '', $found[1]);
    }

    /** The longest picture the browser sends, from its shrinking options. */
    private function maxChars(string $file): int
    {
        $this->assertSame(1, preg_match('/maxChars: ([\d_]+),/', $this->web($file), $found), $file);

        return (int) str_replace('_', '', $found[1]);
    }

    /** The "max" of a field's validation rule, as "file#field". */
    private function rule(string $where): int
    {
        [$file, $field] = explode('#', $where);
        $this->assertSame(1, preg_match("/'$field' => \\[[^\\n]*'max:(\\d+)'/", (string) file_get_contents(app_path($file)), $found), $where);

        return (int) $found[1];
    }
}
