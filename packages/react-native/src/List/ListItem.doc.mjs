// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "ListItem",
  displayName: "List Item",
  import: "@astryxdesign/react-native",
  group: "List",
  category: "Table & List",
  usage: {
    description: "List item with label, description, start/end content slots, and interactive patterns.\n\nOn React Native (iOS and Android): it matches the web component, with the platform differences below.\n\nDifferences from the web component:\n- isSelected is exposed as the selected state: React Native has no aria-current, which core uses for the current row\n\nNative additions: toggle row.",
  },
  props: [
    {
      name: "label",
      type: "string",
      description: "Primary content. A plain string gets single-line truncation automatically; a ReactNode renders as given, so child components control their own text behavior.",
      required: true,
    },
    {
      name: "description",
      type: "React.ReactNode",
      description: "Secondary content below the label. A plain string gets single-line truncation automatically; a ReactNode lets child components control their own wrapping and line-clamp behavior.",
    },
    {
      name: "startContent",
      type: "React.ReactNode",
      description: "Content rendered before the label area (e.g. icon, avatar).",
    },
    {
      name: "endContent",
      type: "React.ReactNode",
      description: "Content rendered after the label area (e.g. badge, chevron).",
    },
    {
      name: "onClick",
      type: "() => void",
      description: "Press handler; enables the invisible button pattern.",
    },
    {
      name: "href",
      type: "string",
      description: "Link URL; enables the invisible anchor pattern. The destination follows the shared navigation rule described on the Link `href` prop.",
    },
    {
      name: "align",
      type: "'center' | 'start' | 'first-line'",
      description: "Vertical alignment of the start and end content against the label, passed through to Item unchanged. `first-line` keeps a small mark (a status dot, an icon) level with the first line of a wrapped label. See Item.align.",
      default: "'center'",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "Disabled state; interactive rows stay keyboard-reachable, expose aria-disabled, and cannot activate.",
      default: "false",
    },
    {
      name: "isSelected",
      type: "boolean",
      description: "Selected state; marks the item as the current one with aria-current=\"true\" (a list item cannot carry aria-selected).",
      default: "false",
    },
    {
      name: "onPress",
      type: "() => void",
      description: "Called on a press: React Native's name for `onClick`, which it equals (use either). When both are given, `onPress` runs and `onClick` does not.",
    },
    {
      name: "endValue",
      type: "string",
      description: "A trailing value (UIKit's value cell: About › 17.2, a count before a chevron): secondary words before endContent. At accessibility text sizes it moves under the label as a start-aligned line, so the label keeps the row's width and wraps between words, while endContent (a chevron) stays at the end. A pressable row reads it after the description.",
    },
    {
      name: "toggle",
      type: "ListItemToggle",
      description: "A switch at the row's end ({isOn, onChange}): the platform Switch, the row one switch to VoiceOver and TalkBack (it reads on or off; a double-tap flips it). iOS: only the switch flips it (as Settings; the row body is inert); Android: the whole row flips it (Material). A string description is read as the switch's hint. The switch is the row's end content and only action: endContent, endValue, onClick/onPress, href, swipeActions, onLongPress, isFullSwipeAllowed and stateLabel are ignored (a development warning names them); label, description, startContent, tone, labelWeight, isSelected and isDisabled apply.",
    },
    {
      name: "tone",
      type: "'default' | 'destructive'",
      description: "The row's tone: 'destructive' draws the label and the leading slot's ink (marker, start content) in the error colour, stepped to 4.5:1 on the surface, page and pressed fill where the token falls short, as iOS's destructive row in a list (Sign Out, Delete Account); trailing content (a value, a chevron) stays as drawn. Disabled still wins. Default 'default'.",
    },
    {
      name: "labelWeight",
      type: "'normal' | 'medium' | 'semibold' | 'bold'",
      description: "The label's weight ('semibold' for an unread row). Passed to Item; see Item's labelWeight.",
    },
    {
      name: "isFullSwipeAllowed",
      type: "boolean",
      description: "Whether a long swipe fires the outermost entry. Default true. Passed to Item; see Item's isFullSwipeAllowed.",
    },
    {
      name: "onLongPress",
      type: "() => void",
      description: "Called when the row is held for the long-press duration (LONG_PRESS_MS, 500 ms); the hold consumes the touch, so the release does not also run onClick. Passed to Item; see Item's onLongPress.",
    },
    {
      name: "stateLabel",
      type: "string",
      description: "Spoken-only state read after the row's name, never drawn (for example \"Now playing\"). Passed to Item; see Item's stateLabel.",
    },
    {
      name: "labelEndContent",
      type: "React.ReactNode",
      description: "Content drawn right after the label, before the description (an inline Beta badge after a feature's name, as an iOS sheet row's title accessory). It follows the label on its line and moves to the next line when the label fills it, at every text size, so the label is never cut for it; the slot gap separates them. A pressable row and a toggle row read its words right after the label. Passed to Item unchanged; see Item's labelEndContent.",
    },
  ],
  examples: [
    {
      label: "List item",
      code: `
import {List, ListItem} from '@astryxdesign/react-native';

<List><ListItem label="List item" /></List>
`,
    },
    {
      label: "Start and end content",
      code: `
import {Badge, Icon, List, ListItem} from '@astryxdesign/react-native';

<List>
  <ListItem
    label="Release notes"
    description="Version 2.4"
    startContent={<Icon icon="info" size="sm" color="secondary" />}
    endContent={<Badge label="New" variant="success" />}
  />
</List>
`,
    },
    {
      label: "Press and link",
      code: `
import {Icon, List, ListItem} from '@astryxdesign/react-native';

<List>
  <ListItem
    label="Notifications"
    isSelected={false}
    onClick={handleClick}
  />
  <ListItem
    label="Privacy policy"
    href="https://example.com/privacy"
    endContent={<Icon icon="chevronRight" size="sm" color="secondary" />}
  />
</List>
`,
    },
    {
      label: "Long press and spoken-only state",
      code: `
import {List, ListItem} from '@astryxdesign/react-native';

<List>
  <ListItem
    label="So What"
    description="Tap or hold the row"
    stateLabel="Now playing"
    onClick={handleClick}
    onLongPress={handleLongPress}
  />
</List>
`,
    },
    {
      label: "Marks level with the first line",
      code: `
import {List, ListItem, StatusDot, Text} from '@astryxdesign/react-native';

<List>
  <ListItem
    align="first-line"
    label="The nightly build is waiting for a reviewer to approve the release branch merge"
    startContent={<StatusDot variant="warning" label="Waiting" />}
    endContent={<Text type="supporting" color="secondary">5m</Text>}
  />
</List>
`,
    },
  ],
};
