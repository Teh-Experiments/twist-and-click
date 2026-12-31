<?php

namespace Tests\Extensions;

use Illuminate\Support\Collection;
use PhpParser\Node\Expr\MethodCall;
use PhpParser\Node\Identifier;
use PHPStan\Analyser\Scope;
use PHPStan\Reflection\MethodReflection;
use PHPStan\Type\Accessory\AccessoryArrayListType;
use PHPStan\Type\ArrayType;
use PHPStan\Type\DynamicMethodReturnTypeExtension;
use PHPStan\Type\IntegerType;
use PHPStan\Type\Type;
use PHPStan\Type\TypeCombinator;

/**
 * Tells PHPStan (phpstan.neon) that `$collection->values()->all()` is a
 * list: it knows the keys are whole numbers, but not that they run from 0
 * without gaps.
 */
class ListOfValues implements DynamicMethodReturnTypeExtension
{
    public function getClass(): string
    {
        return Collection::class;
    }

    public function isMethodSupported(MethodReflection $methodReflection): bool
    {
        return $methodReflection->getName() === 'all';
    }

    public function getTypeFromMethodCall(MethodReflection $methodReflection, MethodCall $methodCall, Scope $scope): ?Type
    {
        $before = $methodCall->var;
        if (! $before instanceof MethodCall || ! $before->name instanceof Identifier || $before->name->toLowerString() !== 'values') {
            return null;
        }
        $value = $scope->getType($before)->getTemplateType(Collection::class, 'TValue');

        return TypeCombinator::intersect(new ArrayType(new IntegerType, $value), new AccessoryArrayListType);
    }
}
