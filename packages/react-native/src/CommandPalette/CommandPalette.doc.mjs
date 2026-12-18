// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "CommandPalette",
  displayName: "Command Palette",
  import: "@astryxdesign/react-native",
  group: "CommandPalette",
  category: "Overlay",
  keywords: [
    "command",
    "spotlight",
    "launcher",
    "omnibox",
    "quicksearch",
    "palette",
    "finder",
    "search",
    "modal",
    "dialog",
    "navigation",
    "commandmenu",
    "cmdk",
  ],
  usage: {
    description: "A searchable launcher for commands, navigation and actions.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- Items are SearchableItem records ({id, label, auxiliaryData?}); core’s generic item type T has no portable form.\n- renderItem is web-only (a render function): result rows show the label and auxiliaryData.description.\n- width and maxHeight are web-only (number | string unions): the dialog is capped at core’s defaults (640 × 480 dp) and 75 % of the window; the phone sheet is 92 % of the window.\n- No arrow-key highlight or hardware Escape: React Native 0.88 core reports neither from a TextInput. The first result is highlighted, Enter (submit) selects it and a hovering pointer moves the highlight; Android back, the VoiceOver escape gesture, a scrim tap or a swipe down on the sheet handle close the palette.\n- React Native has no listbox, option or aria-activedescendant: results are a list of buttons (selected in picker mode) and the highlight is not announced.\n- Screen-reader focus is left to the system Modal and the query field’s autofocus, and is not returned to an opener (the palette holds no trigger ref); not measured.\n- The sheet and dialog rise above the on-screen keyboard from React Native Keyboard events; whether an Android Modal window also resizes is not measured.",
    bestPractices: [
      {
        guidance: true,
        description: "Keep each result row to one option: core’s renderItem, which draws custom row content, is not offered here, and buttons or links cannot be nested in a row.",
      },
      {
        guidance: false,
        description: "Intercept the query field’s input in a way that breaks IME composition or caret movement.",
      },
    ],
  },
  props: [
    {
      name: "isOpen",
      type: "boolean",
      description: "isOpen.",
      required: true,
    },
    {
      name: "onOpenChange",
      type: "(isOpen: boolean) => void",
      description: "onOpenChange.",
      required: true,
    },
    {
      name: "searchSource",
      type: "SearchSource",
      description: "searchSource.",
      required: true,
    },
    {
      name: "input",
      type: "React.ReactNode",
      description: "input.",
    },
    {
      name: "footer",
      type: "React.ReactNode",
      description: "Defaults to CommandPaletteFooter, whose key hints draw only when React Native reports a hardware keyboard (on a device, none).",
    },
    {
      name: "emptySearchText",
      type: "React.ReactNode",
      description: "emptySearchText.",
      default: "'No results'",
    },
    {
      name: "emptyBootstrapText",
      type: "React.ReactNode",
      description: "emptyBootstrapText.",
      default: "'Type to search'",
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
    {
      name: "label",
      type: "string",
      description: "label.",
      default: "'Command palette'",
    },
    {
      name: "isInline",
      type: "boolean",
      description: "isInline.",
      default: "false",
    },
  ],
  examples: [
    {
      label: "Open from a trigger",
      code: `
import {Button, CommandPalette, Text, VStack} from '@astryxdesign/react-native';

<VStack
  gap={2}
>
  <Button label="Commands" onClick={handleClick} />
  <Text type="supporting" color="secondary">
    No command run yet
  </Text>
  <CommandPalette
    isOpen={false}
    searchSource={{search, bootstrap}}
    onOpenChange={setIsOpen}
    onValueChange={setValue}
  />
</VStack>
`,
    },
    {
      label: "Five hundred results",
      code: `
import {Button, CommandPalette, VStack} from '@astryxdesign/react-native';

<VStack
  gap={2}
>
  <Button
    label="Go to file"
    variant="secondary"
    onClick={handleClick}
  />
  <CommandPalette
    isOpen={false}
    searchSource={{search, bootstrap}}
    label="Go to file"
    onOpenChange={setIsOpen}
  />
</VStack>
`,
    },
    {
      label: "Custom input and footer",
      code: `
import {CommandPalette, CommandPaletteFooter, CommandPaletteInput, Icon} from '@astryxdesign/react-native';

<CommandPalette
  isOpen
  isInline
  searchSource={{search, bootstrap}}
  label="Actions"
  onOpenChange={setIsOpen}
  input={
    <CommandPaletteInput
      label="Search actions"
      placeholder="Run an action…"
      endContent={
        <Icon
          icon="microphone"
          color="secondary"
          label="Voice search"
        />
      }
    />
  }
  footer={
    <CommandPaletteFooter>
      Recent actions first
    </CommandPaletteFooter>
  }
/>
`,
    },
  ],
};
