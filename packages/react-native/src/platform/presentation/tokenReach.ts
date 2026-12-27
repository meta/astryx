// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Theme tokens that reach a system control (the platform's `tokenReach.data.json`; its README, "Theme tokens that reach the
 * native views"): when a component draws the OS control for `presentation: 'native'`, the theme adapter forwards exactly
 * the tokens the map lists for that control and platform, and what an app laid over the theme beyond them cannot
 * reach the control. This hook says so, once per control and token, in development, through the platform's warning
 * seam (`warnTokenCannotReach`):
 *
 * - the provider's `tokens` overrides (`AstryxProvider tokens={{light: {font: {family: {body: [...]}}}}}`): every
 *   overridden token path the control's row lists as unreachable — a custom font on a system picker, a radius on the
 *   Material date dialogs; a token the control has nothing to do with (a page background) says nothing;
 * - the provider's `components` rules for the component (`components={{Button: [{when: {}, text: {fontFamily: …}}]}}`):
 *   every property they set, named as `components.Button.text.fontFamily` (with the token a `$` value names), since
 *   theme component overrides never reach a system control (every row lists them).
 *
 * A theme's own `components` rules (iOS Default's continuous corners and filled field boxes) are the theme's drawn-path
 * styling and warn nothing: the theme chose native presentation knowing them. Nothing is checked when the control
 * draws its default (`isNative` false) or in a release build.
 */
import React from 'react';
import {Platform} from 'react-native';
import {warnTokenCannotReach} from '../../../platform/src/theme/tokenReach';
import type {
  TokenReachControlName,
  TokenReachPlatform,
} from '../../../platform/src/index';
import type {ComponentOverrideTarget} from '../../theme/generated/componentTargets';
import type {ComponentOverrideRule} from '../../theme/componentOverrideTypes';
import {useAstryxContextValue} from '../../theme/internal/state';

const SLOTS = ['root', 'text', 'icon', 'track'] as const;

/** The override paths one component's provider rules set: `components.Button.text.fontFamily` (+ ` ($color.x)` for a token value). */
export function componentOverridePaths(
  target: string,
  rules: readonly ComponentOverrideRule[] | undefined,
): readonly string[] {
  if (rules === undefined) {
    return [];
  }
  const paths = new Set<string>();
  for (const rule of rules) {
    for (const slot of SLOTS) {
      const style = rule[slot] as Readonly<Record<string, unknown>> | undefined;
      if (style === undefined) {
        continue;
      }
      for (const [property, value] of Object.entries(style)) {
        if (value === undefined) {
          continue;
        }
        paths.add(
          typeof value === 'string' && value.startsWith('$')
            ? `components.${target}.${slot}.${property} (${value})`
            : `components.${target}.${slot}.${property}`,
        );
      }
    }
    if (rule.scope !== undefined) {
      for (const token of Object.keys(rule.scope)) {
        paths.add(`components.${target}.scope.${token}`);
      }
    }
  }
  return [...paths];
}

export interface TokenReachCheck {
  /** The platform view the component draws (`NativeButton`, `DatePickerView`, `AstryxDatePicker`). */
  readonly control: TokenReachControlName;
  /** The library component (`Button`, `DateInput`): named in the warning, and the `components` target checked. */
  readonly component: ComponentOverrideTarget | string;
  /** The control is drawn natively now (false: the default control draws, nothing to check). */
  readonly isNative: boolean;
}

function platform(): TokenReachPlatform {
  return Platform.OS === 'android' ? 'android' : 'ios';
}

/** Every provider override to check against `control`'s reach: the token paths, then the component's rule properties. */
export function overrideCandidates(
  component: string,
  tokenOverridePaths: readonly string[],
  rules: readonly ComponentOverrideRule[] | undefined,
): readonly string[] {
  return [...tokenOverridePaths, ...componentOverridePaths(component, rules)];
}

/** Warns once per control and token for every provider override the system control cannot take (see the file comment). */
export function useTokenReachWarnings({
  control,
  component,
  isNative,
}: TokenReachCheck): void {
  const {inputs} = useAstryxContextValue();
  const rules = inputs.components?.[component as ComponentOverrideTarget];
  const paths = inputs.tokenOverridePaths;
  React.useEffect(() => {
    if (!isNative || !__DEV__) {
      return;
    }
    // The platform's seam decides from the map (unreachable only) and says each pair once; a token that reaches, or one
    // the control has nothing to do with, warns nothing.
    for (const token of overrideCandidates(component, paths, rules)) {
      warnTokenCannotReach(control, token, {platform: platform(), component});
    }
  }, [isNative, control, component, paths, rules]);
}
