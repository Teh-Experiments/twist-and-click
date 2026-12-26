<?php

namespace Tests\Support;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Compares what the API answers in the tests with what openapi.json says it
 * answers. The web app's types are checked against that file, so with this a
 * field that goes missing, changes type or starts to be null is noticed.
 *
 * Only successful JSON answers are compared, and a field the file does not
 * mention is fine.
 */
final class ApiDescription
{
    /** Items compared of a long list: the rest are built the same way. */
    private const ITEMS = 25;

    /** @var array<string, mixed>|null */
    private static ?array $spec = null;

    /** The first difference between an answer and its description, or null. */
    public static function difference(Request $request, mixed $response): ?string
    {
        $route = $request->route();
        if (! $response instanceof JsonResponse || ! $response->isSuccessful() || $response->isEmpty() || $route === null) {
            return null;
        }
        self::$spec ??= json_decode((string) file_get_contents(base_path('openapi.json')), true, 512, JSON_THROW_ON_ERROR);

        $path = '/'.preg_replace(['#^api/#', '#\?}#'], ['', '}'], $route->uri());
        $method = strtolower($request->method());
        $answers = self::$spec['paths'][$path][$method]['responses'] ?? null;
        if ($answers === null) {
            return "$method $path is not in openapi.json";
        }
        $schema = $answers[(string) $response->getStatusCode()]['content']['application/json']['schema'] ?? null;
        if ($schema === null) {
            return "$method $path: no {$response->getStatusCode()} answer in openapi.json";
        }
        $wrong = self::compare(json_decode($response->getContent()), $schema, '');

        return $wrong === null ? null : "$method $path: $wrong";
    }

    /** @param  array<string, mixed>|bool  $schema */
    private static function compare(mixed $value, array|bool $schema, string $at): ?string
    {
        if (is_bool($schema)) {
            return null;
        }
        if (isset($schema['$ref'])) {
            return self::compare($value, self::$spec['components']['schemas'][basename($schema['$ref'])], $at);
        }
        foreach ($schema['allOf'] ?? [] as $part) {
            if ($wrong = self::compare($value, $part, $at)) {
                return $wrong;
            }
        }
        $choices = $schema['anyOf'] ?? $schema['oneOf'] ?? [];
        if ($choices !== []) {
            $wrong = array_map(fn ($s) => self::compare($value, $s, $at), $choices);

            return in_array(null, $wrong, true) ? null : implode(' / ', $wrong);
        }

        return self::type($value, $schema, $at) ?? self::inside($value, $schema, $at);
    }

    /** @param  array<string, mixed>  $schema */
    private static function type(mixed $value, array $schema, string $at): ?string
    {
        $types = (array) ($schema['type'] ?? []);
        $type = match (true) {
            is_null($value) => 'null',
            is_bool($value) => 'boolean',
            is_int($value) => 'integer',
            is_float($value) => 'number',
            is_string($value) => 'string',
            is_array($value) => 'array',
            default => 'object',
        };
        if ($types !== [] && ! in_array($type, $types, true) && ! ($type === 'integer' && in_array('number', $types, true))) {
            return "$at is $type, not ".implode(' or ', $types);
        }
        $allowed = isset($schema['const']) ? [$schema['const']] : ($schema['enum'] ?? null);
        if ($allowed !== null && $value !== null && ! in_array($value, $allowed, true)) {
            return "$at is ".json_encode($value).', not one of '.json_encode($allowed);
        }

        return null;
    }

    /** @param  array<string, mixed>  $schema */
    private static function inside(mixed $value, array $schema, string $at): ?string
    {
        if (is_array($value)) {
            foreach (array_slice($value, 0, self::ITEMS) as $i => $item) {
                $of = $schema['prefixItems'][$i] ?? $schema['items'] ?? true;
                if ($wrong = self::compare($item, $of, "$at.$i")) {
                    return $wrong;
                }
            }
        }
        if (is_object($value)) {
            foreach ($schema['required'] ?? [] as $key) {
                if (! property_exists($value, $key)) {
                    return "$at.$key is missing";
                }
            }
            foreach (get_object_vars($value) as $key => $item) {
                $of = $schema['properties'][$key] ?? $schema['additionalProperties'] ?? true;
                if ($wrong = self::compare($item, $of, "$at.$key")) {
                    return $wrong;
                }
            }
        }

        return null;
    }
}
