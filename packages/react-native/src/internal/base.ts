// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/internal/base.ts
 * @input A component's shared base props (`id`, `isHidden`)
 * @output The React Native props to spread on the component's baseTarget (and the inspector's ref while it records)
 * @position Runtime base every component imports (rn-library.md section 3.2, A §3.4). `isHidden` hides
 *   without unmounting, so internal state and layout measurement survive.
 */
import type {ViewStyle} from 'react-native';
import type {RNBaseProps} from '../contract/base';
import {inspectRefFor} from '../platform/inspect/registry';

export interface BaseTargetProps {
  testID?: string;
  nativeID?: string;
  style?: ViewStyle;
  accessibilityElementsHidden?: boolean;
  importantForAccessibility?: 'auto' | 'no-hide-descendants';
  /** The component inspector's ref (platform/inspect), only while an inspector is recording this component. */
  ref?: (node: unknown) => void;
}

const HIDDEN_STYLE: ViewStyle = {display: 'none'};

/**
 * `id` → `testID` and `nativeID`; `isHidden` → `display: 'none'`, hidden from VoiceOver
 * (`accessibilityElementsHidden`) and TalkBack (`importantForAccessibility`). Merge `style` with the
 * target's own style last so `display: 'none'` wins.
 */
export function baseTargetProps(props: RNBaseProps): BaseTargetProps {
  const result: BaseTargetProps = {};
  if (props.id !== undefined && props.id !== '') {
    result.testID = props.id;
    result.nativeID = props.id;
  }
  if (props.isHidden === true) {
    result.style = HIDDEN_STYLE;
    result.accessibilityElementsHidden = true;
    result.importantForAccessibility = 'no-hide-descendants';
  }
  // The component inspector: while an InspectProvider records, `useInspectable(name, base)` tagged these props and the
  // base target carries the registration's ref (a host with a ref of its own merges it with `withInspectRef`).
  const inspect = inspectRefFor(props);
  if (inspect) {
    result.ref = inspect;
  }
  return result;
}
