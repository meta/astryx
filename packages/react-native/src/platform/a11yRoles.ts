// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Accessibility roles that differ by platform. React Native maps `combobox` to a Spinner-like class on Android but to
 * no trait at all on iOS (the simulator's accessibility tree showed a generic element, M2), while UIKit's pop-up and
 * pull-down buttons are buttons; so a trigger that opens a list is a button on iOS and a combobox elsewhere.
 */
import {Platform} from 'react-native';

/** The role of a trigger that opens an option list (Selector, MultiSelector, ComplexSelector). */
export function listTriggerRole(): 'button' | 'combobox' {
  return Platform.OS === 'ios' ? 'button' : 'combobox';
}

/**
 * The native role a menu row adds on iOS. React Native's Fabric view gives `accessibilityRole="menuitem"` no trait and no
 * role description there, so VoiceOver read a row as plain text (QA-10); `role` wins over `accessibilityRole` in native
 * code, so a row that also sets `role="button"` reads as a button, as a system menu's actions do. Elsewhere none: the
 * menu item role stands.
 */
export function menuRowNativeRole(): 'button' | undefined {
  return Platform.OS === 'ios' ? 'button' : undefined;
}
