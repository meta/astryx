// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/internal/platformRoles.ts
 * @input The platform the bundle runs on (read with `Platform.select` at call time, so a test can mock it), a part's
 *   position in its group
 * @output The role names and position words that differ between iOS and Android because React Native 0.88 maps
 *   roles to different native semantics on each (A §4.1 says what core intends; this file says how RN gets there)
 * @position Accessibility runtime beside internal/a11y.ts. These choices set what the
 *   view exposes; they say nothing about what VoiceOver or TalkBack read, which only a device can show.
 *
 * Why each choice (RN 0.88 sources, `RCTViewComponentView.mm`, `accessibilityPropsConversions.h`,
 * `ReactAccessibilityDelegate.kt`):
 * - iOS maps `tab` and `tablist` to no UIAccessibility trait at all (a tab reads as a bare element); `tabbar` maps to
 *   the tab-bar trait. A2 showed that trait's container does not treat its tabs alike: in the same strip the selected
 *   tab exposed `RadioButton` + TabButton and the others plain `Button` (UIKit decides per element, not from what the
 *   view sets). So on iOS every tab is a button with the selected state and the strip carries no trait (role
 *   `none`); the tab's place ("2 of 3") is words in the value on both platforms. Android maps `tab` to the "Tab" role
 *   description and `tablist` to "Tab list"; it has no `tabbar` mapping.
 * - Android maps `togglebutton` to `android.widget.ToggleButton`, which TalkBack reads as a switch ("on … Switch");
 *   `button` with the `selected` state reads "selected … Button", and TalkBack says nothing for an unselected button,
 *   so the words "not selected" go in the value. iOS maps `togglebutton` to the button trait plus a
 *   "checked/unchecked" value, which is the pressed state core intends there.
 */
import {Platform} from 'react-native';
import type {AccessibilityRole, AccessibilityValue} from 'react-native';
import type {Position} from './composition';
import {formatNumber} from '../i18n/numbers';
import {isIOS} from '../platform/constants';

/** The role a tab exposes: the button trait on iOS (the same for every tab; only `selected` differs), `tab` on Android. */
export function tabRole(): AccessibilityRole {
  return Platform.select<AccessibilityRole>({ios: 'button', default: 'tab'});
}

/** The role a strip of tabs exposes: none on iOS (the tab-bar trait treated its tabs unevenly, A2), `tablist` on Android. */
export function tabListRole(): AccessibilityRole {
  return Platform.select<AccessibilityRole>({ios: 'none', default: 'tablist'});
}

/** The position words a template needs. */
export interface PositionStrings {
  readonly locale: string;
  /** Template `{index} of {count}`. */
  readonly positionOf: string;
}

function localized(
  strings: Pick<PositionStrings, 'locale'>,
  value: number,
): string {
  return formatNumber(strings, value);
}

/** "2 of 3" for a part at `position` (one-based in the words), or undefined outside a group. */
export function positionWords(
  strings: PositionStrings,
  position: Position | null,
): string | undefined {
  if (position === null || position.count < 2) {
    return undefined;
  }
  return strings.positionOf
    .replace('{index}', localized(strings, position.index + 1))
    .replace('{count}', localized(strings, position.count));
}

/**
 * The value a tab exposes for its place in the strip, on both platforms: React Native gives a plain view no collection
 * position, and on iOS no tab-bar container counts the tabs any more (tabListRole), so the words go in the value.
 */
export function tabPositionValue(
  strings: PositionStrings,
  position: Position | null,
): AccessibilityValue | undefined {
  const words = positionWords(strings, position);
  return words === undefined ? undefined : {text: words};
}

/** The words a two-state press control needs. */
export interface ToggleStrings {
  /** "not selected": Android's unselected toggle state, which TalkBack does not say on its own. */
  readonly notSelected: string;
}

/** What a two-state press control (ToggleButton, a toggle chip) exposes for its pressed state on each platform. */
export interface ToggleButtonAccessibility {
  readonly accessibilityRole: AccessibilityRole;
  readonly accessibilityState: {checked?: boolean; selected?: boolean};
  readonly accessibilityValue?: AccessibilityValue;
}

/**
 * iOS: role `togglebutton` (the button trait with a "checked/unchecked" value) and `checked`. Android: role `button`
 * with `selected` (TalkBack: "selected … Button") and a value text in both states: "not selected" while unpressed,
 * empty while pressed (TalkBack says "selected" itself from `View.isSelected`). React Native's Android view manager
 * rebuilds the content description only when the label or hint changes or a value with a string `text` arrives;
 * `selected` alone never rebuilds it, so a pressed state with no value text kept "…, not selected" from before. Never
 * `togglebutton` there, which RN turns into a widget TalkBack calls a switch. Merge other states (disabled, busy) into
 * `accessibilityState` at the call site, and pass `accessibilityValue` whenever it is present.
 */
/** What `toggleButtonAccessibility` reads: the pressed state and the words (pass `useStrings()`). */
export interface ToggleButtonAccessibilityOptions {
  readonly isPressed: boolean;
  readonly strings: ToggleStrings;
}

export function toggleButtonAccessibility({
  isPressed,
  strings,
}: ToggleButtonAccessibilityOptions): ToggleButtonAccessibility {
  return Platform.select<ToggleButtonAccessibility>({
    ios: {
      accessibilityRole: 'togglebutton',
      accessibilityState: {checked: isPressed},
    },
    default: {
      accessibilityRole: 'button',
      accessibilityState: {selected: isPressed},
      accessibilityValue: {text: isPressed ? '' : strings.notSelected},
    },
  });
}

/** What `withExpandedState` reads: the open state of the menu or popover a control opens, and the words. */
export interface ExpandedStateOptions {
  /** Whether the menu or popover is showing (`aria-expanded`); undefined says no expanded state. */
  readonly expanded: boolean | undefined;
  readonly strings: {readonly collapsed: string};
}

/**
 * The accessibility value of a control that opens a menu or popover. React Native's iOS view says "expanded" for
 * `accessibilityState.expanded` true and nothing for false, so on iOS a closed control adds "collapsed" after its own
 * value words; Android's view says both states itself, so the value is unchanged there.
 */
export function withExpandedState(
  value: AccessibilityValue | undefined,
  {expanded, strings}: ExpandedStateOptions,
): AccessibilityValue | undefined {
  if (expanded !== false || !isIOS()) {
    return value;
  }
  const own = value?.text;
  return {
    ...value,
    text:
      own !== undefined && own !== ''
        ? `${own}, ${strings.collapsed}`
        : strings.collapsed,
  };
}
