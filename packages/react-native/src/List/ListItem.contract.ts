// Copyright (c) Meta Platforms, Inc. and affiliates.

// The component's contract: core's documentation (packages/core/src/List/ListItem.doc.mjs) with this library's additions (./ListItem.additions.ts).
// upstream commit 01b75141fcfb7a0e3c8dfa4dcc8c66b5eba38746 (core 0.7.17)
// web-only, not offered here:
//   interactiveRef (web element reference)
//   target (HTML link target)
//   rel (HTML link relationship)
//   itemKey (a union of different kinds has no Swift or Kotlin form)
//   swipe (type "Swipe" has no portable definition yet)
// diverges from upstream:
//   onPress (React Native's name for core's onClick, a full equivalent; when both are given onPress runs)
//   endValue (As on Item: passed through to Item's trailing value)
//   toggle (Core ListItem has no toggle row; iOS Settings and Material lists put a switch at the row's end, the row one switch element)
//   tone (Core ListItem has no tone; iOS draws a destructive row (Button(role: .destructive) in a List: Sign Out, Delete Account) with its label in the error colour; passed to Item)
//   swipeActions (upstream lists it web-only; passed through to Item, which draws the row's swipe with responder handlers and Animated)
//   swipeBehavior (offered with swipeActions (upstream lists both web-only))
//   onLongPress (As on Item: passed through to Item's hold handler)
//   stateLabel (As on Item: passed through to Item's spoken-only state)
//   labelWeight (As on Item: passed through to Item's label weight)
//   isFullSwipeAllowed (As on Item: passed through to Item's full-swipe switch)
//   description (core's ListItem source takes a node (the doc says string), as on Item: passed through)
//   labelEndContent (As on Item: passed through to Item unchanged (core Item's label is a node, so the web passes the label and its badge together; here the label is words, so the content after it is its own slot))
// library additions (core does not document them; offered on iOS and Android): onPress, endValue, toggle, tone, labelWeight, isFullSwipeAllowed, onLongPress, stateLabel, labelEndContent
// type overrides:
//   description (doc type replaced by `React.ReactNode`, DECISIONS A5)
// checkContract warnings: none
// library types, imported:
//   ListItemToggle (src/List/listItemToggle)
//   ItemSwipeAction (src/Item/itemSwipe)
// forwarded handle: none
// Base props attach to the root.
import type * as React from 'react';
import type {AstryxSharedBaseProps, ContractData} from '../contract/base';
import type {ItemSwipeAction} from '../Item/itemSwipe';
import type {ListItemToggle} from '../List/listItemToggle';

/** ListItem core contract: shared by iOS and Android. */
export interface ListItemCoreProps extends AstryxSharedBaseProps {
  /** Primary content. A plain string gets single-line truncation automatically; a ReactNode renders as given, so child components control their own text behavior. */
  label: string;
  /** Secondary content below the label. A plain string gets single-line truncation automatically; a ReactNode lets child components control their own wrapping and line-clamp behavior. */
  description?: React.ReactNode;
  /** Content rendered before the label area (e.g. icon, avatar). */
  startContent?: React.ReactNode;
  /** Content rendered after the label area (e.g. badge, chevron). */
  endContent?: React.ReactNode;
  /** Click handler; enables the invisible button pattern. */
  onClick?: () => void;
  /** Link URL; enables the invisible anchor pattern. The destination follows the shared navigation rule described on the Link `href` prop. */
  href?: string;
  /** Vertical alignment of the start and end content against the label, passed through to Item unchanged. `first-line` keeps a small mark (a status dot, an icon) level with the first line of a wrapped label. See Item.align. */
  align?: 'center' | 'start' | 'first-line';
  /** Disabled state; interactive rows stay keyboard-reachable, expose aria-disabled, and cannot activate. */
  isDisabled?: boolean;
  /** Selected state; marks the item as the current one with aria-current="true" (a list item cannot carry aria-selected). */
  isSelected?: boolean;
  /** Deprecated (DEP-0017): pass swipe={createSwipe({leading, trailing})} instead. Each entry is `{id?, label, icon?, onActivate, isDisabled?, variant?: 'neutral' | 'accent' | 'destructive', hasRemoval?}`. Passed through to Item unchanged; astryx upgrade rewrites static uses. */
  swipeActions?: {
    leading?: ReadonlyArray<ItemSwipeAction>;
    trailing?: ReadonlyArray<ItemSwipeAction>;
  };
  /** Deprecated (DEP-0017): pass swipeBehavior in createSwipe's options instead. Passed through to Item unchanged; astryx upgrade rewrites static uses. */
  swipeBehavior?: 'reveal' | 'commit';
  /** Called on a press: React Native's name for `onClick`, which it equals (use either). When both are given, `onPress` runs and `onClick` does not. */
  onPress?: () => void;
  /** A trailing value (UIKit's value cell: About › 17.2, a count before a chevron): secondary words before endContent. At accessibility text sizes it moves under the label as a start-aligned line, so the label keeps the row's width and wraps between words, while endContent (a chevron) stays at the end. A pressable row reads it after the description. */
  endValue?: string;
  /** A switch at the row's end ({isOn, onChange}): the platform Switch, the row one switch to VoiceOver and TalkBack (it reads on or off; a double-tap flips it). iOS: only the switch flips it (as Settings; the row body is inert); Android: the whole row flips it (Material). A string description is read as the switch's hint. The switch is the row's end content and only action: endContent, endValue, onClick/onPress, href, swipeActions, onLongPress, isFullSwipeAllowed and stateLabel are ignored (a development warning names them); label, description, startContent, tone, labelWeight, isSelected and isDisabled apply. */
  toggle?: ListItemToggle;
  /** The row's tone: 'destructive' draws the label and the leading slot's ink (marker, start content) in the error colour, stepped to 4.5:1 on the surface, page and pressed fill where the token falls short, as iOS's destructive row in a list (Sign Out, Delete Account); trailing content (a value, a chevron) stays as drawn. Disabled still wins. Default 'default'. */
  tone?: 'default' | 'destructive';
  /** The label's weight ('semibold' for an unread row). Passed to Item; see Item's labelWeight. */
  labelWeight?: 'normal' | 'medium' | 'semibold' | 'bold';
  /** Whether a long swipe fires the outermost entry. Default true. Passed to Item; see Item's isFullSwipeAllowed. */
  isFullSwipeAllowed?: boolean;
  /** Called when the row is held for the long-press duration (LONG_PRESS_MS, 500 ms); the hold consumes the touch, so the release does not also run onClick. Passed to Item; see Item's onLongPress. */
  onLongPress?: () => void;
  /** Spoken-only state read after the row's name, never drawn (for example "Now playing"). Passed to Item; see Item's stateLabel. */
  stateLabel?: string;
  /** Content drawn right after the label, before the description (an inline Beta badge after a feature's name, as an iOS sheet row's title accessory). It follows the label on its line and moves to the next line when the label fills it, at every text size, so the label is never cut for it; the slot gap separates them. A pressable row and a toggle row read its words right after the label. Passed to Item unchanged; see Item's labelEndContent. */
  labelEndContent?: React.ReactNode;
}

export const LIST_ITEM_CONTRACT: ContractData = {
  name: 'ListItem',
  baseTarget: 'root',
  core: {
    label: {kind: 'string', required: true},
    description: {kind: 'content', required: false},
    startContent: {kind: 'content', required: false},
    endContent: {kind: 'content', required: false},
    onClick: {kind: 'fn', required: false},
    href: {kind: 'string', required: false},
    align: {
      kind: 'enum',
      required: false,
      values: ['center', 'start', 'first-line'],
      default: 'center',
    },
    isDisabled: {kind: 'boolean', required: false, default: false},
    isSelected: {kind: 'boolean', required: false, default: false},
    swipeActions: {kind: 'record', required: false},
    swipeBehavior: {
      kind: 'enum',
      required: false,
      values: ['reveal', 'commit'],
      default: 'reveal',
    },
    onPress: {kind: 'fn', required: false},
    endValue: {kind: 'string', required: false},
    toggle: {kind: 'named', required: false},
    tone: {kind: 'enum', required: false, values: ['default', 'destructive']},
    labelWeight: {
      kind: 'enum',
      required: false,
      values: ['normal', 'medium', 'semibold', 'bold'],
    },
    isFullSwipeAllowed: {kind: 'boolean', required: false},
    onLongPress: {kind: 'fn', required: false},
    stateLabel: {kind: 'string', required: false},
    labelEndContent: {kind: 'content', required: false},
  },
  platforms: {ios: [], android: []},
  projections: {},
  webOnly: ['interactiveRef', 'target', 'rel', 'itemKey', 'swipe'],
  divergesFromUpstream: [
    'onPress',
    'endValue',
    'toggle',
    'tone',
    'swipeActions',
    'swipeBehavior',
    'onLongPress',
    'stateLabel',
    'labelWeight',
    'isFullSwipeAllowed',
    'description',
    'labelEndContent',
  ],
  typeOverrides: ['description'],
};
