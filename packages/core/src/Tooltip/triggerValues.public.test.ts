// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file triggerValues.public.test.ts
 * @input The public `focusTrigger` and `touchTrigger` types of Tooltip,
 *   HoverCard, their hooks and the Layer touch hook
 * @output Compile-time checks that the current values compile, and that each
 *   deprecated alias still compiles
 * @position Public type contract for packages/core/src/Tooltip and
 *   packages/core/src/HoverCard. The `expectTypeOf` assertions run in
 *   `pnpm -F @astryxdesign/core typecheck`.
 */

import {describe, expectTypeOf, it} from 'vitest';
import type {
  TooltipFocusTrigger,
  TooltipOptions,
  TooltipProps,
  TooltipTouchTrigger,
} from './index';
import type {
  HoverCardFocusTrigger,
  HoverCardOptions,
  HoverCardProps,
  HoverCardTouchTrigger,
} from '../HoverCard/index';
import type {LayerTouchTrigger, UseTouchTriggerOptions} from '../Layer/index';

describe('trigger value types', () => {
  it('accepts none and always, the current values', () => {
    expectTypeOf<
      'auto' | 'always' | 'none'
    >().toMatchTypeOf<TooltipFocusTrigger>();
    expectTypeOf<
      'auto' | 'always' | 'none'
    >().toMatchTypeOf<TooltipTouchTrigger>();
    expectTypeOf<
      'auto' | 'always' | 'none'
    >().toMatchTypeOf<HoverCardFocusTrigger>();
    expectTypeOf<
      'auto' | 'always' | 'none'
    >().toMatchTypeOf<HoverCardTouchTrigger>();
    expectTypeOf<
      'auto' | 'always' | 'none'
    >().toMatchTypeOf<LayerTouchTrigger>();
    expectTypeOf<{
      focusTrigger: 'none';
      touchTrigger: 'always';
    }>().toMatchTypeOf<Partial<TooltipProps>>();
    expectTypeOf<{
      focusTrigger: 'none';
      touchTrigger: 'always';
    }>().toMatchTypeOf<TooltipOptions>();
    expectTypeOf<{
      focusTrigger: 'none';
      touchTrigger: 'always';
    }>().toMatchTypeOf<Partial<HoverCardProps>>();
    expectTypeOf<{
      focusTrigger: 'none';
      touchTrigger: 'always';
    }>().toMatchTypeOf<HoverCardOptions>();
  });

  it('still accepts the deprecated never and tap', () => {
    expectTypeOf<'never'>().toMatchTypeOf<TooltipFocusTrigger>();
    expectTypeOf<'tap'>().toMatchTypeOf<TooltipTouchTrigger>();
    expectTypeOf<'never'>().toMatchTypeOf<HoverCardFocusTrigger>();
    expectTypeOf<'tap'>().toMatchTypeOf<HoverCardTouchTrigger>();
    expectTypeOf<'tap'>().toMatchTypeOf<LayerTouchTrigger>();
    expectTypeOf<'tap'>().toMatchTypeOf<
      UseTouchTriggerOptions['touchTrigger']
    >();
  });
});
