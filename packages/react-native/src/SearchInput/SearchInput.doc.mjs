// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "SearchInput",
  displayName: "Search Input",
  import: "@astryxdesign/react-native",
  usage: {
    description: "The phone's search field: magnifier, the query, clear, a way out while editing, and an end slot.\n\nOn React Native (iOS and Android): this library only: Core and lab have no such component.\n\nNotes:\n- The fill follows the surface under it (muted on the page; on a sheet, dialog or popover a translucent fill, iOS’s tertiarySystemFill model); its faint-fill edge uses an approximate lightness step, not a measured contrast judgement on device.\n- Core 0.7.17’s search input is TextInput type=\"search\", which keeps the text field’s look; this phone search field keeps TextInput’s names (label, value, onChange, placeholder, onEnter, isDisabled, hasAutoFocus, onFocus/onBlur, presentation) and adds onCancel, cancelLabel, hasCancel, hasPersistentCancel and endContent.\n- The default field is drawn over React Native’s TextInput (not UISearchBar, which lives in a navigation item); presentation native is the system’s own field (UISearchTextField on iOS, Material 3’s filled search box on Android) with the way out beside it, which does not animate. No scope bar, no tokens (use Tokenizer), no suggestions view of its own (the results are the app’s list).\n- Cancel (iOS) slides in on the theme’s fast timing; whether that matches UIKit’s animation is not measured. Android’s search bar does not expand into Material’s full-screen search view.\n- On iOS the capsule narrows and Cancel slides on the native driver, but the text inside takes its new width at once: a long query that scrolls re-flows in one step rather than with the capsule.\n\nNative additions: native presentation.",
  },
  props: [
    {
      name: "label",
      type: "string",
      description: "The field's name for screen readers (core TextInput `label`); never drawn: the placeholder and the magnifier say what it is.",
      required: true,
    },
    {
      name: "value",
      type: "string",
      description: "The query (core TextInput, controlled).",
      required: true,
    },
    {
      name: "onChange",
      type: "(value: string) => void",
      description: "Called with the new query as the person types or clears it, and with '' when Cancel or Back ends the search (core TextInput).",
    },
    {
      name: "placeholder",
      type: "string",
      description: "Words shown while the field is empty (core TextInput). Default: the translated \"Search\".",
    },
    {
      name: "onEnter",
      type: "() => void",
      description: "Called when the person presses the keyboard's Search key (core TextInput `onEnter`).",
    },
    {
      name: "onFocus",
      type: "() => void",
      description: "Called when the field gains focus, however it came (the library's TextInput `onFocus`).",
    },
    {
      name: "onBlur",
      type: "() => void",
      description: "Called when the field loses focus (the library's TextInput `onBlur`).",
    },
    {
      name: "onCancel",
      type: "() => void",
      description: "Called after Cancel (iOS) or Back (Android) cleared the query and dismissed the keyboard: the search is over. Never\ncalled for the clear button, which only empties the query and keeps the field focused.",
    },
    {
      name: "cancelLabel",
      type: "string",
      description: "The words on the way out: Cancel's label on iOS (iOS 26+: the glass × circle's name, default the translated \"Close\"),\nBack's spoken name on Android. Default: the translated \"Cancel\".",
    },
    {
      name: "hasCancel",
      type: "boolean",
      description: "Whether the field offers its way out at all: iOS's Cancel beside the field, Android's Back in place of the\nmagnifier, shown while the field is being edited. Default true. False: neither, ever (`hasPersistentCancel` is then\nignored), and the capsule keeps the full width while editing, for a screen that offers its own way out.",
      default: "true",
    },
    {
      name: "hasPersistentCancel",
      type: "boolean",
      description: "Keeps the way out shown while the field is not focused (UISearchBar `showsCancelButton`): Cancel stays beside the\nfield on iOS (in place of `endContent`), Back stays at the leading edge on Android, so a search stays open after\nthe keyboard is put away. Default: shown only while editing.",
      default: "false",
    },
    {
      name: "endContent",
      type: "React.ReactNode",
      description: "Shown at the end while the field is not being edited (an Avatar): on iOS beside the capsule, which Cancel replaces\nwhile editing; on Android inside the bar, which the clear button replaces while there is a query.",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "Disables the field (core TextInput).",
      default: "false",
    },
    {
      name: "hasAutoFocus",
      type: "boolean",
      description: "Focuses the field when it mounts (core TextInput).",
      default: "false",
    },
    {
      name: "presentation",
      type: "'default' | 'native'",
      description: "Which control draws the field. 'default': the Astryx search field (the filled capsule). 'native': the operating\nsystem's search field (UISearchTextField on iOS, Material 3's filled search box on Android), with the same way out\nand end slot beside it, falling back to the Astryx field with a development warning where no native host is\navailable. Default 'default'.",
      default: "'default'",
    },
  ],
  examples: [
    {
      label: "Search with live results",
      code: `
import {Avatar, SearchInput} from '@astryxdesign/react-native';

<SearchInput
  label="Search places"
  placeholder="Search Maps"
  value={query}
  onChange={setQuery}
  endContent={<Avatar name="Ada Park" size="md" />}
/>
`,
    },
  ],
};
