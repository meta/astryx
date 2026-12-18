// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "CommandPaletteInput",
  displayName: "Command Palette Input",
  import: "@astryxdesign/react-native",
  group: "CommandPalette",
  category: "Overlay",
  usage: {
    description: "Use CommandPaletteInput inside CommandPalette for a popup-backed command query, or as an independent search field when no result popup is present.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- No arrow-key or Escape handling: React Native 0.88 core reports neither from a TextInput; inside a palette Enter (submit) selects the highlighted result.\n- The combobox has no relation to its results (React Native has no aria-controls or aria-activedescendant).",
    bestPractices: [
      {
        guidance: true,
        description: "Pass a concise label that identifies what can be searched when \"Search commands\" does not describe it; the placeholder is never the field's name.",
      },
      {
        guidance: true,
        description: "Use endContent for short supporting controls or shortcut hints at the trailing edge.",
      },
      {
        guidance: false,
        description: "Override combobox role or popup state. CommandPaletteInput owns those semantics when connected to CommandPalette.",
      },
    ],
  },
  props: [
    {
      name: "placeholder",
      type: "string",
      description: "Placeholder text for the input.",
      default: "'Search…'",
    },
    {
      name: "label",
      type: "string",
      description: "Accessible label for the query field, announced by screen readers. Defaults to the translated \"Search commands\"; the placeholder is never used as the name.",
    },
    {
      name: "hasAutoFocus",
      type: "boolean",
      description: "Auto-focus the input when mounted. Automatically disabled when inside an inline command palette.",
      default: "true",
    },
    {
      name: "endContent",
      type: "React.ReactNode",
      description: "Content rendered at the trailing end of the input, after the spinner. Use for clear buttons or keyboard shortcut hints.",
    },
    {
      name: "value",
      type: "string",
      description: "Search value. When omitted inside CommandPalette, reads from context.",
    },
    {
      name: "onValueChange",
      type: "(value: string) => void",
      description: "Called when search value changes. When omitted inside CommandPalette, writes to context.",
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
