// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The accessibility props every platform view forwards: one `Pick` of React Native's
 * `ViewProps`, passed through in the present render (to the native view) and the absent render (to the plain `View`
 * that stands in), so a screen reader hears the same control either way. Views that deliberately carry none (their
 * trigger or children carry theirs) say so in their docs.
 */
import type {ViewProps} from 'react-native';

export type AccessibilityProps = Pick<
  ViewProps,
  | 'accessible'
  | 'accessibilityLabel'
  | 'accessibilityHint'
  | 'accessibilityRole'
  | 'accessibilityState'
  | 'accessibilityValue'
  | 'accessibilityActions'
  | 'onAccessibilityAction'
  | 'onAccessibilityEscape'
  | 'accessibilityElementsHidden'
  | 'importantForAccessibility'
  | 'accessibilityLanguage'
  | 'accessibilityLiveRegion'
  | 'accessibilityViewIsModal'
>;
