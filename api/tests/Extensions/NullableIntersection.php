<?php

namespace Tests\Extensions;

use Dedoc\Scramble\Extensions\TypeToSchemaExtension;
use Dedoc\Scramble\Support\Generator\Combined\AnyOf;
use Dedoc\Scramble\Support\Generator\Types\NullType as NullSchema;
use Dedoc\Scramble\Support\Type\IntersectionType;
use Dedoc\Scramble\Support\Type\NullType;
use Dedoc\Scramble\Support\Type\Type;
use Dedoc\Scramble\Support\Type\Union;

/**
 * Describes `(Resource&array{...})|null` as something that can be null:
 * Scramble leaves the null out of an intersection. For openapi.json only.
 */
class NullableIntersection extends TypeToSchemaExtension
{
    public function shouldHandle(Type $type): bool
    {
        return $type instanceof Union && count($type->types) === 2
            && collect($type->types)->contains(fn (Type $t) => $t instanceof NullType)
            && collect($type->types)->contains(fn (Type $t) => $t instanceof IntersectionType);
    }

    public function toSchema(Type $type): AnyOf
    {
        /** @var Union $type */
        $thing = collect($type->types)->firstOrFail(fn (Type $t) => $t instanceof IntersectionType);

        return (new AnyOf)->setItems([$this->openApiTransformer->transform($thing), new NullSchema]);
    }
}
