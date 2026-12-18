// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "ChatComposerInput",
  displayName: "Chat Composer Input",
  import: "@astryxdesign/react-native",
  group: "Chat",
  usage: {
    description: "Pass ChatComposerInput to ChatComposer's input slot when the draft needs trigger menus, inline tokens, history recall, dictation insertion, or file intake.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- Text size: the field grows to maxRows lines at the current text size (the lines grow with it), then scrolls, as Messages’ field does; the system accessibility audit reports that scrolling cap as partial Dynamic Type support.\n- No trigger menus (@ / typeahead) and no inline token badges: the React Native TextInput holds plain text only, so tokens stay as their serialized text (triggers, debounceMs, pasteAsToken web-only).\n- No history recall: ArrowUp/ArrowDown are not reported by the RN TextInput from a touch keyboard (hasHistory web-only).\n- No paste handling or file intake (onPaste, onFiles web-only; React Native core has no paste event or drop target).\n- No imperative ChatComposerInputHandle (insertToken, expandToken, insertText, getValue; handleRef web-only): the forwarded ref is InputHandle (focus, blur, isFocused), the only ref the library forwards.\n- onKeyDown is web-only: Return submits (Send key) or, with enterKeyHint=\"enter\", inserts a line break; a hardware keyboard’s Shift+Enter newline is not distinguished.",
    bestPractices: [
      {
        guidance: true,
        description: "Programmatic text or token insertion (core’s handleRef) is not offered here; the forwarded ref is InputHandle (focus, blur, isFocused).",
      },
      {
        guidance: true,
        description: "File paste and drop (core’s onFiles) is not offered here: React Native’s TextInput receives neither.",
      },
      {
        guidance: false,
        description: "Use custom token rendering for ordinary mentions or commands; prefer the structured badge form so tokens remain predictable and themeable.",
      },
    ],
  },
  props: [
    {
      name: "value",
      type: "string",
      description: "Controlled input value. Pair with onChange for two-way binding.",
    },
    {
      name: "onChange",
      type: "(value: string) => void",
      description: "Called when the input value changes. The serialized string includes token placeholders.",
    },
    {
      name: "placeholder",
      type: "string",
      description: "Placeholder text shown when the input is empty.",
      default: "'Type a message...'",
    },
    {
      name: "maxRows",
      type: "number",
      description: "Maximum visible rows before the input scrolls. Use a lower value in compact layouts.",
      default: "8",
    },
    {
      name: "label",
      type: "string",
      description: "Accessible label announced by screen readers.",
      default: "'Message input'",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "Disables the input. Use during streaming or when a prerequisite is unmet.",
      default: "false",
    },
    {
      name: "onSubmit",
      type: "(value: string) => void",
      description: "Called when the user presses Enter without Shift. The serialized value includes token placeholders.",
    },
    {
      name: "enterKeyHint",
      type: "'enter' | 'done' | 'go' | 'next' | 'previous' | 'search' | 'send'",
      description: "What the Return key of a touch keyboard says (the native enterkeyhint). Enter sends the message, so it defaults to send and iOS shows its Send key. When onKeyDown makes Enter insert a line break on touch keyboards, pass enter so the key shows Return again.",
      default: "'send'",
    },
  ],
  examples: [
    {
      label: "Message field",
      code: `
import {ChatComposerInput} from '@astryxdesign/react-native';

<ChatComposerInput
  value=""
  onChange={setValue}
  onSubmit={handleSubmit}
/>
`,
    },
    {
      label: "Grows to three rows, then scrolls",
      code: `
import {ChatComposerInput} from '@astryxdesign/react-native';

<ChatComposerInput
  maxRows={3}
  placeholder="Describe the bug…"
  value={"Line one\\nLine two\\nLine three\\nLine four"}
  onChange={setValue}
/>
`,
    },
    {
      label: "Return inserts a line break",
      code: `
import {ChatComposerInput} from '@astryxdesign/react-native';

<ChatComposerInput enterKeyHint="enter" label="Notes" />
`,
    },
  ],
};
