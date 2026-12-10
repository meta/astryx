// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {ViewStyle} from 'react-native';
import type {RNBaseProps} from '../contract/base';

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
  // The library's copy also hands the component inspector's ref to the base target; its registry is not published,
  // so the app-local components are not listed by the inspector.
  return result;
}
