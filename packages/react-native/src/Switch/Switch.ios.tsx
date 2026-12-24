// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Switch — an on/off toggle that takes effect immediately (core Switch), iOS view.
 * @input label, value + onChange(checked), size, description, labelIcon, labelTooltip, isOptional/isRequired,
 *   isLabelHidden, isLoading, isDisabled + disabledMessage, status, isBackSwipeAllowed (labelPosition/labelSpacing are not offered on Apple platforms: the row follows the system toggle layout); id/isHidden on the root row
 * @output a floor-tall row with the label block and the switch (token-drawn by default); the status detached below
 * @position settings that apply at once (use a checkbox for form submission)
 * Drawn by default: core's track and thumb from tokens, the thumb sliding at the theme's fast
 *   duration, the `toggle` haptic on a tap; the thumb can also be dragged across the track (as UISwitch's and the
 *   Material switch's): it follows the finger, a release past the midpoint or a flick commits (one onChange), short of
 *   it the thumb slides back. RN/system control only under a native opt-in (the theme's
 *   `native.presentation`, iOS Default; the provider's `nativePresentation`, e.g. `{Switch: 'adaptive-native'}`) on a
 *   theme whose radius.full is a pill: React Native `Switch` (UISwitch / Material switch), tinted from tokens (under a
 *   theme that prefers platform controls UISwitch keeps its own colours); it keeps its platform metrics (`size` sets the
 *   row rhythm only). isLoading draws a spinner beside the switch.
 * Accessibility: the switch is the one element (role switch, checked), named label + required + error and hinted by
 *   description, other status and the disabled reason; a tap anywhere on the row toggles it, a screen reader's activate too
 *   (the drag is a convenience, never the only way).
 * Composition: Field/internal FieldShell (label in the row) + LabelBlock; one body in Switch.shared.tsx.
 */
import React from 'react';
import type {RNBaseProps} from '../contract/base';
import type {SwitchCoreProps} from './Switch.contract';
import {SwitchBody} from './Switch.shared';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {inspectProps} from '../platform/inspect/registry';

export type SwitchProps = SwitchCoreProps & RNBaseProps;

export function Switch(props: SwitchProps): React.JSX.Element {
  useInspectable('Switch', props);
  // Upstream Switch.ts (onlyOn, Swift component API A2): Apple rows put the label leading and the switch trailing.
  return (
    <SwitchBody
      {...inspectProps(props)}
      labelPosition="start"
      labelSpacing="spread"
    />
  );
}
