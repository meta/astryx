// Copyright (c) Meta Platforms, Inc. and affiliates.

// RN additions for ListItem (rn-library.md section 4). The upstream object, packages/native/src/components/ListItem.ts
// (Copyright (c) Meta Platforms, Inc. and affiliates, MIT; see upstream/LICENSE), is copied unchanged. Its
// contract is the `.contract.ts` beside it. `swipeActions`/`swipeBehavior` diverge from that object, as on Item:
// they pass through to Item, which draws the swipe itself (partial-gap batch 1).
import type {RNAdditions} from '../contract/additions';
import {
  ON_PRESS_PROP,
  ON_PRESS_REASON,
  ON_PRESS_SAME_MEANING,
} from '../internal/pressProps';

export const additions: RNAdditions = {
  name: 'ListItem',
  doc: {file: 'List/ListItem'},
  baseTarget: 'root',
  slots: {
    label: 'text',
    description: 'content',
    startContent: 'content',
    endContent: 'content',
    labelEndContent: 'content',
  },
  callbacks: ['onClick'],
  sameMeaning: {
    onClick: 'a press, as in Compose',
    onLongPress:
      "a hold, as React Native's Pressable onLongPress (no event argument), past the shared press controller",
    onPress: ON_PRESS_SAME_MEANING,
  },
  webOnly: {
    target: 'HTML link target',
    rel: 'HTML link relationship',
  },
  divergesFromUpstream: {
    onPress: ON_PRESS_REASON,
    endValue: "As on Item: passed through to Item's trailing value",
    toggle:
      "Core ListItem has no toggle row; iOS Settings and Material lists put a switch at the row's end, the row one switch element",
    tone: 'Core ListItem has no tone; iOS draws a destructive row (Button(role: .destructive) in a List: Sign Out, Delete Account) with its label in the error colour; passed to Item',
    swipeActions:
      "upstream lists it web-only; passed through to Item, which draws the row's swipe with responder handlers and Animated",
    swipeBehavior: 'offered with swipeActions (upstream lists both web-only)',
    onLongPress: "As on Item: passed through to Item's hold handler",
    stateLabel: "As on Item: passed through to Item's spoken-only state",
    labelWeight: "As on Item: passed through to Item's label weight",
    isFullSwipeAllowed:
      "As on Item: passed through to Item's full-swipe switch",
    description:
      "core's ListItem source takes a node (the doc says string), as on Item: passed through",
    labelEndContent:
      "As on Item: passed through to Item unchanged (core Item's label is a node, so the web passes the label and its badge together; here the label is words, so the content after it is its own slot)",
  },
  libraryProps: {
    onPress: ON_PRESS_PROP,
    endValue: {
      type: {kind: 'string'},
      optional: true,
      doc: "A trailing value (UIKit's value cell: About › 17.2, a count before a chevron): secondary words before endContent. At accessibility text sizes it moves under the label as a start-aligned line, so the label keeps the row's width and wraps between words, while endContent (a chevron) stays at the end. A pressable row reads it after the description.",
    },
    toggle: {
      type: {kind: 'named', name: 'ListItemToggle'},
      optional: true,
      doc: "A switch at the row's end ({isOn, onChange}): the platform Switch, the row one switch to VoiceOver and TalkBack (it reads on or off; a double-tap flips it). iOS: only the switch flips it (as Settings; the row body is inert); Android: the whole row flips it (Material). A string description is read as the switch's hint. The switch is the row's end content and only action: endContent, endValue, onClick/onPress, href, swipeActions, onLongPress, isFullSwipeAllowed and stateLabel are ignored (a development warning names them); label, description, startContent, tone, labelWeight, isSelected and isDisabled apply.",
    },
    tone: {
      type: {kind: 'enum', values: ['default', 'destructive']},
      optional: true,
      doc: "The row's tone: 'destructive' draws the label and the leading slot's ink (marker, start content) in the error colour, stepped to 4.5:1 on the surface, page and pressed fill where the token falls short, as iOS's destructive row in a list (Sign Out, Delete Account); trailing content (a value, a chevron) stays as drawn. Disabled still wins. Default 'default'.",
    },
    labelWeight: {
      type: {kind: 'enum', values: ['normal', 'medium', 'semibold', 'bold']},
      optional: true,
      doc: "The label's weight ('semibold' for an unread row). Passed to Item; see Item's labelWeight.",
    },
    isFullSwipeAllowed: {
      type: {kind: 'boolean'},
      optional: true,
      doc: "Whether a long swipe fires the outermost entry. Default true. Passed to Item; see Item's isFullSwipeAllowed.",
    },
    onLongPress: {
      type: {kind: 'fn', args: []},
      optional: true,
      doc: "Called when the row is held for the long-press duration (LONG_PRESS_MS, 500 ms); the hold consumes the touch, so the release does not also run onClick. Passed to Item; see Item's onLongPress.",
    },
    stateLabel: {
      type: {kind: 'string'},
      optional: true,
      doc: 'Spoken-only state read after the row\'s name, never drawn (for example "Now playing"). Passed to Item; see Item\'s stateLabel.',
    },
    labelEndContent: {
      type: {kind: 'content'},
      optional: true,
      doc: "Content drawn right after the label, before the description (an inline Beta badge after a feature's name, as an iOS sheet row's title accessory). It follows the label on its line and moves to the next line when the label fills it, at every text size, so the label is never cut for it; the slot gap separates them. A pressable row and a toggle row read its words right after the label. Passed to Item unchanged; see Item's labelEndContent.",
    },
  },
  typeImports: {
    ListItemToggle: 'List/listItemToggle',
    ItemSwipeAction: 'Item/itemSwipe',
  },
  typeOverrides: {description: 'React.ReactNode'},
};
