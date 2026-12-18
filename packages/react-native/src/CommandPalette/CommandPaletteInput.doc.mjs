// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "CommandPaletteInput",
  displayName: "Command Palette Input",
  import: "@astryxdesign/react-native",
  group: "CommandPalette",
  category: "Overlay",
  usage: {
    description: "The palette's query field.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- No arrow-key or Escape handling: React Native 0.88 core reports neither from a TextInput; inside a palette Enter (submit) selects the highlighted result.\n- The combobox has no relation to its results (React Native has no aria-controls or aria-activedescendant).",
    bestPractices: [],
  },
  props: [
    {
      name: "placeholder",
      type: "string",
      description: "placeholder.",
      default: "'Search…'",
    },
    {
      name: "label",
      type: "string",
      description: "label.",
    },
    {
      name: "hasAutoFocus",
      type: "boolean",
      description: "hasAutoFocus.",
      default: "true",
    },
    {
      name: "endContent",
      type: "React.ReactNode",
      description: "endContent.",
    },
    {
      name: "value",
      type: "string",
      description: "value.",
    },
    {
      name: "onValueChange",
      type: "(value: string) => void",
      description: "onValueChange.",
    },
  ],
  examples: [
    {
      label: "Search field",
      code: `
import {CommandPaletteInput} from '@astryxdesign/react-native';

<CommandPaletteInput
  placeholder="Search commands, files, or actions..."
  hasAutoFocus={false}
  value=""
  onValueChange={setValue}
/>
`,
    },
    {
      label: "Trailing shortcut and label",
      code: `
import {CommandPaletteInput, Kbd} from '@astryxdesign/react-native';

<CommandPaletteInput
  label="Search files"
  placeholder="Find a file…"
  hasAutoFocus={false}
  value=""
  onValueChange={setValue}
  endContent={<Kbd keys="mod+p" />}
/>
`,
    },
  ],
};
