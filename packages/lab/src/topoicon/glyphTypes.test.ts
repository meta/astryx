// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file glyphTypes.test.ts
 * @input The glyph and icon-set axis types, and the sets in iconSet.ts
 * @output Type tests: glyph axes type-check only on glyphs that declare
 *   them (unions keep the common axes), and set axes keep their value types
 * @position Internal to Lab; `pnpm typecheck` runs the assertions; Vitest
 *   runs the file as a no-op
 */

import {describe, expectTypeOf, it} from 'vitest';

import {
  withOptionalAxes,
  type AxisDecl,
  type DefineIconSet,
  type IconGlyph,
  type IconProps,
  type MonoSet,
  type NoAxes,
  type SetIconProps,
  type StandardSet,
  type WithAxis,
} from './glyphTypes';
import {define, mono, standard, withAxis} from './iconSet';

type Battery = IconGlyph<{level: number}>;
type BatteryCharging = IconGlyph<{level: number}>;
type Bell = IconGlyph<NoAxes>;
type Volume = IconGlyph<{level: number; muted: number}>;

declare module './glyphTypes' {
  interface IconRegistry {
    'type-test-battery': Battery;
    'type-test-bell': Bell;
  }
}

describe('glyph value axes in the type system', () => {
  it('a glyph with a level axis accepts a numeric level; a bell has none', () => {
    expectTypeOf<{icon: Battery; level: number}>().toExtend<
      IconProps<Battery>
    >();
    expectTypeOf<{icon: Battery}>().toExtend<IconProps<Battery>>();
    expectTypeOf<IconProps<Bell>>().not.toHaveProperty('level');
    expectTypeOf<{icon: Battery; level: string}>().not.toExtend<
      IconProps<Battery>
    >();
  });

  it('unions allow only the axes every member declares', () => {
    expectTypeOf<{icon: Battery | BatteryCharging; level: number}>().toExtend<
      IconProps<Battery | BatteryCharging>
    >();
    expectTypeOf<IconProps<Battery | Bell>>().not.toHaveProperty('level');
    expectTypeOf<{icon: Battery | Bell}>().toExtend<
      IconProps<Battery | Bell>
    >();
    expectTypeOf<{icon: Battery | Volume; level: number}>().toExtend<
      IconProps<Battery | Volume>
    >();
    expectTypeOf<IconProps<Battery | Volume>>().not.toHaveProperty('muted');
  });

  it('dynamic sets get optional axes', () => {
    const glyph: Bell = {name: 'bell', axes: {}};
    const dynamic = withOptionalAxes<{level: number}>(glyph);
    expectTypeOf({icon: dynamic, level: 0.6}).toExtend<
      IconProps<typeof dynamic>
    >();
  });

  it('string names keep axis types only through the typed registry', () => {
    expectTypeOf<{icon: 'type-test-battery'; level: number}>().toExtend<
      IconProps<'type-test-battery'>
    >();
    expectTypeOf<IconProps<'type-test-bell'>>().not.toHaveProperty('level');
  });
});

describe('set axes in the type system', () => {
  it('the implementation matches the declared signatures', () => {
    expectTypeOf(define).toEqualTypeOf<DefineIconSet>();
    expectTypeOf(withAxis).toEqualTypeOf<WithAxis>();
    expectTypeOf(standard).toEqualTypeOf<StandardSet>();
    expectTypeOf(mono).toEqualTypeOf<MonoSet>();
  });

  it("the set's axes are props, typed by the set's declarations", () => {
    expectTypeOf<{icon: Bell; weight: 700}>().toExtend<
      SetIconProps<StandardSet, Bell>
    >();
    expectTypeOf<{
      icon: Bell;
      weight: 500;
      roundness: number;
      pixelGrid: 12;
    }>().toExtend<SetIconProps<StandardSet, Bell>>();
    expectTypeOf<{icon: Bell; weight: 650}>().not.toExtend<
      SetIconProps<StandardSet, Bell>
    >();
    expectTypeOf<{icon: Bell; weight: 650}>().toExtend<
      SetIconProps<MonoSet, Bell>
    >();
    expectTypeOf<{icon: Bell; pixelGrid: 9}>().not.toExtend<
      SetIconProps<StandardSet, Bell>
    >();
  });

  it("the glyph's own axes still come from the glyph", () => {
    expectTypeOf<{icon: Battery; weight: 700; level: number}>().toExtend<
      SetIconProps<StandardSet, Battery>
    >();
    expectTypeOf<SetIconProps<StandardSet, Bell>>().not.toHaveProperty('level');
    expectTypeOf<SetIconProps<StandardSet, Bell>>().not.toHaveProperty('width');
  });

  it('a theme swaps the weight implementation and its value type, or adds an axis', () => {
    const linearWeight: AxisDecl<number> = {
      type: 'number',
      default: 500,
      apply: () => ({}),
    };
    const brand = withAxis(standard, 'weight', linearWeight, 'brand');
    expectTypeOf(brand.axes.weight).toEqualTypeOf<AxisDecl<number>>();
    expectTypeOf<{icon: Bell; weight: 650}>().toExtend<
      SetIconProps<typeof brand, Bell>
    >();
    const width: AxisDecl<number> = {
      type: 'number',
      default: 1,
      apply: () => ({}),
    };
    const wide = withAxis(standard, 'width', width);
    expectTypeOf(wide.axes.width).toEqualTypeOf<AxisDecl<number>>();
    expectTypeOf<{icon: Bell; width: number}>().toExtend<
      SetIconProps<typeof wide, Bell>
    >();
  });
});
