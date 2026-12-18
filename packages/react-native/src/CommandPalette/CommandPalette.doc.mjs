// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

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
    description: "CommandPalette is a searchable dialog for quick access to commands, navigation, and actions. Use it as a keyboard-driven launcher powered by SearchSource for filtering and selection.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- Items are SearchableItem records ({id, label, auxiliaryData?}); core’s generic item type T has no portable form.\n- renderItem is web-only (a render function): result rows show the label and auxiliaryData.description.\n- width and maxHeight are web-only (number | string unions): the dialog is capped at core’s defaults (640 × 480 dp) and 75 % of the window; the phone sheet is 92 % of the window.\n- No arrow-key highlight or hardware Escape: React Native 0.88 core reports neither from a TextInput. The first result is highlighted, Enter (submit) selects it and a hovering pointer moves the highlight; Android back, the VoiceOver escape gesture, a scrim tap or a swipe down on the sheet handle close the palette.\n- React Native has no listbox, option or aria-activedescendant: results are a list of buttons (selected in picker mode) and the highlight is not announced.\n- Screen-reader focus is left to the system Modal and the query field’s autofocus, and is not returned to an opener (the palette holds no trigger ref); not measured.\n- The sheet and dialog rise above the on-screen keyboard from React Native Keyboard events; whether an Android Modal window also resizes is not measured.",
    bestPractices: [
      {
        guidance: true,
        description: "Provide a searchSource with bootstrap results so users see useful options before typing.",
      },
      {
        guidance: true,
        description: "Use auxiliaryData.group on items to automatically organize results into labeled sections.",
      },
      {
        guidance: true,
        description: "Provide a specific label when more than one command palette can appear in the same product surface.",
      },
      {
        guidance: true,
        description: "Keep each result row to one option: core’s renderItem, which draws custom row content, is not offered here, and buttons or links cannot be nested in a row.",
      },
      {
        guidance: false,
        description: "Intercept the query field’s input in a way that breaks IME composition or caret movement.",
      },
      {
        guidance: false,
        description: "Use CommandPalette for simple dropdowns or menus; use Menu or Selector for inline selections.",
      },
      {
        guidance: false,
        description: "Add too many groups or items; curate results to keep the palette fast and scannable.",
      },
    ],
  },
  props: [
    {
      name: "isOpen",
      type: "boolean",
      description: "Whether the command palette dialog is visible.",
      required: true,
    },
    {
      name: "onOpenChange",
      type: "(isOpen: boolean) => void",
      description: "Called when the palette visibility changes.",
      required: true,
    },
    {
      name: "searchSource",
      type: "SearchSource",
      description: "Search source providing items via search(query) and bootstrap(). Use createStaticSource for static lists.",
      required: true,
    },
    {
      name: "input",
      type: "React.ReactNode",
      description: "Input slot. Defaults to CommandPaletteInput with standard behavior.",
    },
    {
      name: "footer",
      type: "React.ReactNode",
      description: "Footer slot. Defaults to CommandPaletteFooter, whose key hints draw only when React Native reports a hardware keyboard (on a device, none).",
    },
    {
      name: "emptySearchText",
      type: "React.ReactNode",
      description: "Content shown when a search query returns no results.",
      default: "'No results'",
    },
    {
      name: "emptyBootstrapText",
      type: "React.ReactNode",
      description: "Content shown when there is no search query and bootstrap() returns nothing.",
      default: "'Type to search'",
    },
    {
      name: "value",
      type: "string",
      description: "Controlled selected value for picker mode.",
    },
    {
      name: "onValueChange",
      type: "(value: string) => void",
      description: "Called when the selected value changes in picker mode.",
    },
    {
      name: "label",
      type: "string",
      description: "Accessible label for the command palette dialog.",
      default: "'Command palette'",
    },
    {
      name: "isInline",
      type: "boolean",
      description: "Renders command palette content inline without modal behavior. Automatically disables input auto-focus and initial highlighted-item auto-scroll. For documentation previews and showcases only.",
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
