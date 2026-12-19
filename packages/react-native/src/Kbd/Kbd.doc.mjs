// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "Kbd",
  displayName: "Kbd",
  import: "@astryxdesign/react-native",
  category: "Content",
  keywords: [
    "kbd",
    "keyboard",
    "shortcut",
    "hotkey",
    "keybinding",
    "keystroke",
    "keycombo",
    "modifier",
    "accelerator",
  ],
  usage: {
    description: "A keyboard shortcut shown as key badges.\n\nOn React Native (iOS and Android): it matches the web component.\n\nDifferences from the web component:\n- Not offered here: `aria-label`, `aria-labelledby` (web only).",
    bestPractices: [],
  },
  props: [
    {
      name: "keys",
      type: "string",
      description: "Special keys: mod (⌘ on Apple platforms, Ctrl elsewhere), ctrl, alt and shift (Apple symbols on Apple platforms, Ctrl, Alt and Shift text elsewhere), meta (⌘ on Apple platforms, Win elsewhere), enter, backspace, escape, tab, up, down, left, right, plus.",
      required: true,
    },
  ],
  examples: [
    {
      label: "Keyboard shortcut",
      code: `
import {Kbd} from '@astryxdesign/react-native';

<Kbd keys="mod+k" />
`,
    },
    {
      label: "Shortcuts beside their actions",
      code: `
import {HStack, Kbd, StackItem, Text, VStack} from '@astryxdesign/react-native';

<VStack
  gap={2}
>
  <HStack gap={2} vAlign="center">
    <StackItem size="fill"><Text>Search</Text></StackItem>
    <Kbd keys="mod+k" />
  </HStack>
  <HStack gap={2} vAlign="center">
    <StackItem size="fill">
      <Text>New message</Text>
    </StackItem>
    <Kbd keys="mod+shift+n" />
  </HStack>
  <HStack gap={2} vAlign="center">
    <StackItem size="fill"><Text>Send</Text></StackItem>
    <Kbd keys="mod+enter" />
  </HStack>
  <HStack gap={2} vAlign="center">
    <StackItem size="fill">
      <Text>Close panel</Text>
    </StackItem>
    <Kbd keys="esc" />
  </HStack>
  <HStack gap={2} vAlign="center">
    <StackItem size="fill">
      <Text>Previous result</Text>
    </StackItem>
    <Kbd keys="shift+up" />
  </HStack>
</VStack>
`,
    },
  ],
};
