// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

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
    description: "Renders a keyboard shortcut as styled key badges. Use Kbd in tooltips, menus, and help text to show key combinations.\n\nOn React Native (iOS and Android): it matches the web component.\n\nDifferences from the web component:\n- Not offered here: `aria-label`, `aria-labelledby` (web only).",
    bestPractices: [
      {
        guidance: true,
        description: "Place shortcuts near the action they trigger: in a tooltip, menu item, or inline instruction.",
      },
      {
        guidance: true,
        description: "Use mod instead of ctrl or cmd; it automatically adapts to the user's platform.",
      },
      {
        guidance: true,
        description: "Let Kbd name the shortcut: screen readers hear the keys as words, such as \"Command + K\".",
      },
      {
        guidance: false,
        description: "Use Kbd as the only way to discover an action; shortcuts should supplement visible controls, not replace them.",
      },
      {
        guidance: false,
        description: "Expect Kbd to handle the key press. It only shows the keys; listen for the shortcut in your own code.",
      },
    ],
  },
  props: [
    {
      name: "keys",
      type: "string",
      description: "Keyboard shortcut string. Use \"+\" to separate keys. Special keys: mod (⌘ on Apple platforms, Ctrl elsewhere), ctrl, alt and shift (Apple symbols on Apple platforms, Ctrl, Alt and Shift text elsewhere), meta (⌘ on Apple platforms, Win elsewhere), enter, backspace, escape, tab, up, down, left, right, plus. Aliases: esc for escape and return for enter.",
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
