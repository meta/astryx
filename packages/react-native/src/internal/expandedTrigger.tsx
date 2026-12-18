// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The open state of a menu or popover, said by the control that opens it (web: `aria-expanded`, with `aria-haspopup`
 * naming a menu).
 * @input the owner's open state and its hint (ExpandedTriggerProvider), or a control's own `isExpanded`
 * @output `accessibilityState.expanded`, the words for the closed state on iOS, and the hint naming the menu
 * @position DropdownMenu's `renderTrigger` puts the provider around the control it draws; the library's
 *   press controls (Button, IconButton, Avatar, Token, list rows) read it, so a library control as a custom trigger
 *   says the state with no prop. The first control that reads it takes it: it hides the provider from its own content.
 */
import React from 'react';
import type {AccessibilityValue} from 'react-native';
import {isIOS} from '../platform/constants';

/** What a menu or popover hands the control that opens it. */
export interface ExpandedTrigger {
  /** Whether the menu or popover is showing. */
  readonly isExpanded: boolean;
  /** The hint for the control: what activating it opens (DropdownMenu: the menu word). Undefined adds none. */
  readonly hint?: string | undefined;
}

const ExpandedTriggerContext = React.createContext<ExpandedTrigger | null>(
  null,
);

/** Puts an owner's open state around the control its `renderTrigger` draws. */
export function ExpandedTriggerProvider({
  value,
  children,
}: {
  value: ExpandedTrigger;
  children: React.ReactNode;
}): React.JSX.Element {
  return (
    <ExpandedTriggerContext.Provider value={value}>
      {children}
    </ExpandedTriggerContext.Provider>
  );
}

/** What a control spreads onto its press surface for an expanded state. */
export interface ExpandedAccessibility {
  /** The state: `expanded` set only when the control says one. */
  readonly accessibilityState: {expanded?: boolean};
  /**
   * iOS: "collapsed" while closed. React Native's iOS view says "expanded" for `expanded: true` and nothing for false;
   * Android's says both (the expand and collapse actions TalkBack reads). Undefined while open, on Android, or with no
   * state.
   */
  readonly accessibilityValue?: AccessibilityValue;
  /** The owner's hint (the menu word), for a control that has no hint of its own. */
  readonly hint?: string;
  /** Hides the owner's state from the control's content, so a control inside it does not say it again. */
  readonly hide: (children: React.ReactNode) => React.ReactNode;
}

/** The words `expandedAccessibility` reads (pass `useStrings()`). */
export interface ExpandedStrings {
  readonly collapsed: string;
}

/**
 * The expanded state a press control says: its own `isExpanded` when given, else the open state of the menu or popover
 * whose trigger it is (ExpandedTriggerProvider). Merge `accessibilityState` with the control's other states, prefer the
 * control's own hint to `hint`, and wrap the content that can hold other controls in `hide`.
 */
export function useExpandedAccessibility(
  isExpanded: boolean | undefined,
  strings: ExpandedStrings,
): ExpandedAccessibility {
  const owner = React.useContext(ExpandedTriggerContext);
  const expanded = isExpanded ?? owner?.isExpanded;
  return {
    accessibilityState: expanded !== undefined ? {expanded} : {},
    ...(expanded === false && isIOS()
      ? {accessibilityValue: {text: strings.collapsed}}
      : null),
    ...(owner?.hint !== undefined ? {hint: owner.hint} : null),
    hide: hideExpandedTrigger,
  };
}

/** The expanded state a control says (its own, else its owner's), or undefined: to choose a look that can say it. */
export function useExpandedState(
  isExpanded: boolean | undefined,
): boolean | undefined {
  const owner = React.useContext(ExpandedTriggerContext);
  return isExpanded ?? owner?.isExpanded;
}

function hideExpandedTrigger(children: React.ReactNode): React.ReactNode {
  return (
    <ExpandedTriggerContext.Provider value={null}>
      {children}
    </ExpandedTriggerContext.Provider>
  );
}

/**
 * Joins a control's value words with the expanded words (iOS "collapsed"), in that order; undefined when neither has
 * words.
 */
export function joinAccessibilityValue(
  own: AccessibilityValue | undefined,
  expanded: AccessibilityValue | undefined,
): AccessibilityValue | undefined {
  if (expanded === undefined) {
    return own;
  }
  if (own === undefined) {
    return expanded;
  }
  const words = [own.text, expanded.text].filter(
    (text): text is string => text !== undefined && text !== '',
  );
  return {...own, text: words.join(', ')};
}
