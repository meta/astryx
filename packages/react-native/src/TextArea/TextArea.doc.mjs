// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "TextArea",
  displayName: "Text Area",
  import: "@astryxdesign/react-native",
  category: "Form Controls",
  keywords: [
    "textarea",
    "textfield",
    "multiline",
    "comment",
    "message",
    "autoresize",
    "autosize",
    "charlimit",
  ],
  usage: {
    description: "A multi-line text field.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- The counter is read as core words it (\"188 characters remaining\", \"12 characters over the limit\") but announced only while over the limit (each change there); core also announces the remaining count as it nears the limit.\n- An attached status joins the lower edge of the box without sliding under it (the box grows with its rows).\n- Text size: the box grows to maxRows lines at the current text size (the lines grow with it), then scrolls, as Messages’ field does; the system accessibility audit reports that scrolling cap as partial Dynamic Type support.\n- disabledMessage shows on a long press of the field and is the accessibility hint; core shows it on hover/keyboard focus.\n- Tapping the label does not focus the field (React Native has no label-for relation); a tap anywhere on the box does.",
    bestPractices: [],
  },
  props: [
    {
      name: "label",
      type: "string",
      description: "label.",
      required: true,
    },
    {
      name: "value",
      type: "string",
      description: "value.",
      required: true,
    },
    {
      name: "onChange",
      type: "(value: string) => void",
      description: "onChange.",
    },
    {
      name: "isLabelHidden",
      type: "boolean",
      description: "isLabelHidden.",
      default: "false",
    },
    {
      name: "description",
      type: "string",
      description: "description.",
    },
    {
      name: "isOptional",
      type: "boolean",
      description: "isOptional.",
      default: "false",
    },
    {
      name: "isRequired",
      type: "boolean",
      description: "Displays a \"Required\" indicator next to the label and announces it as required.",
      default: "false",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "isDisabled.",
      default: "false",
    },
    {
      name: "isReadOnly",
      type: "boolean",
      description: "isReadOnly.",
      default: "false",
    },
    {
      name: "disabledMessage",
      type: "string",
      description: "With isDisabled, shows a tooltip and keeps the textarea focusable (the field becomes read-only).",
    },
    {
      name: "isLoading",
      type: "boolean",
      description: "isLoading.",
      default: "false",
    },
    {
      name: "placeholder",
      type: "string",
      description: "placeholder.",
    },
    {
      name: "rows",
      type: "number",
      description: "rows.",
      default: "3",
    },
    {
      name: "maxLength",
      type: "number",
      description: "To match the displayed count when validating, count user-perceived characters the same way.",
    },
    {
      name: "status",
      type: "{type: 'warning' | 'error' | 'success'; message?: string}",
      description: "status.",
    },
    {
      name: "statusVariant",
      type: "'attached' | 'detached' | 'tooltip'",
      description: "statusVariant.",
      default: "'attached'",
    },
    {
      name: "labelTooltip",
      type: "string",
      description: "labelTooltip.",
    },
    {
      name: "startIcon",
      type: "IconName",
      description: "Icon name drawn at the leading edge of the text area.",
    },
    {
      name: "hasAutoFocus",
      type: "boolean",
      description: "hasAutoFocus.",
      default: "false",
    },
    {
      name: "size",
      type: "'sm' | 'md' | 'lg'",
      description: "size.",
      default: "'md'",
    },
    {
      name: "onFocus",
      type: "() => void",
      description: "onFocus.",
    },
    {
      name: "onBlur",
      type: "() => void",
      description: "onBlur.",
    },
    {
      name: "enterKeyHint",
      type: "'enter' | 'done' | 'go' | 'next' | 'previous' | 'search' | 'send'",
      description: "What the Return key of the touch keyboard says.",
    },
    {
      name: "inputMode",
      type: "'none' | 'text' | 'tel' | 'url' | 'email' | 'numeric' | 'decimal' | 'search'",
      description: "Which touch keyboard the field asks for, without changing what it accepts.",
    },
    {
      name: "autoCapitalize",
      type: "'none' | 'sentences' | 'words' | 'characters'",
      description: "When the touch keyboard capitalizes. The web's 'off' and 'on' stay web-only.",
    },
    {
      name: "hasAutoCorrect",
      type: "boolean",
      description: "Whether the touch keyboard autocorrects.",
    },
    {
      name: "hasSpellCheck",
      type: "boolean",
      description: "Whether misspellings are marked.",
    },
  ],
  examples: [
    {
      label: "Multi-line field",
      code: `
import {TextArea} from '@astryxdesign/react-native';

<TextArea
  label="Describe the issue"
  placeholder="What happened, and what did you expect?"
  value=""
  onChange={setValue}
/>
`,
    },
    {
      label: "Character limit with a counter",
      code: `
import {TextArea} from '@astryxdesign/react-native';

<TextArea
  label="Bio"
  maxLength={40}
  rows={4}
  value="Designer and occasional baker."
/>
`,
    },
    {
      label: "Sizes and rows",
      code: `
import {TextArea, VStack} from '@astryxdesign/react-native';

<VStack
  gap={3}
>
  <TextArea
    rows={2}
    size="sm"
    label="Small"
    value="Fixed the crash on launch."
    onChange={setValue}
  />
  <TextArea
    rows={2}
    size="md"
    label="Medium"
    value="Fixed the crash on launch."
    onChange={setValue}
  />
  <TextArea
    rows={2}
    size="lg"
    label="Large"
    value="Fixed the crash on launch."
    onChange={setValue}
  />
</VStack>
`,
    },
    {
      label: "Focus and blur",
      code: `
import {TextArea} from '@astryxdesign/react-native';

<TextArea
  label="Reply"
  value=""
  description="Not focused"
  onChange={setValue}
  onFocus={handleFocus}
  onBlur={handleBlur}
/>
`,
    },
  ],
};
