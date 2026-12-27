// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "BottomAccessory",
  displayName: "Bottom Accessory",
  import: "@astryxdesign/react-native",
  usage: {
    description: "What a tab bar carries above itself (a mini player, a running task), on the chrome glass, as iOS 26's UITabAccessory.\n\nOn React Native (iOS and Android): this library only: Core and lab have no such component.\n\nNotes:\n- Core has no tab bar accessory; drawn on the chrome glass as iOS 26’s UITabAccessory looks, not the system’s.\n- Its move between the placements is a layout swap (springing only where the engine’s glass view animates layout).",
  },
  props: [
    {
      name: "children",
      type: "React.ReactNode",
      description: "The accessory's content (a mini player's artwork, title and play button).",
      required: true,
    },
    {
      name: "onClick",
      type: "() => void",
      description: "Pressing the accessory (outside its own buttons): open what it stands for (the full player).",
    },
    {
      name: "onPress",
      type: "() => void",
      description: "Called on a press: React Native's name for `onClick`, which it equals (use either). When both are given, `onPress` runs and `onClick` does not.",
    },
    {
      name: "label",
      type: "string",
      description: "Its name for screen readers when it presses (\"Now playing, Song title\"). Needed with `onClick`.",
    },
  ],
  examples: [
    {
      label: "A mini player above the tab bar",
      code: `
import {BottomAccessory, TabBar} from '@astryxdesign/react-native';

<TabBar bottomAccessory={<BottomAccessory label="Now playing, Morning Mix" onClick={openPlayer}><MiniPlayer /></BottomAccessory>} />
`,
    },
  ],
};
