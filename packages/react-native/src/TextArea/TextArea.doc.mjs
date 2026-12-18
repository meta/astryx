// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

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
    description: "TextArea is a multi-line text input for collecting longer-form content like comments, descriptions, or messages. Use it when the expected input spans multiple lines. For shorter, single-line values, use TextInput.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- The counter is read as core words it (\"188 characters remaining\", \"12 characters over the limit\") but announced only while over the limit (each change there); core also announces the remaining count as it nears the limit.\n- An attached status joins the lower edge of the box without sliding under it (the box grows with its rows).\n- Text size: the box grows to maxRows lines at the current text size (the lines grow with it), then scrolls, as Messages’ field does; the system accessibility audit reports that scrolling cap as partial Dynamic Type support.\n- disabledMessage shows on a long press of the field and is the accessibility hint; core shows it on hover/keyboard focus.\n- Tapping the label does not focus the field (React Native has no label-for relation); a tap anywhere on the box does.",
    bestPractices: [
      {
        guidance: true,
        description: "Provide a visible label so users know what to enter. If the label must be hidden, set isLabelHidden with a descriptive label for screen readers.",
      },
      {
        guidance: true,
        description: "Set maxLength with a character counter when there is a defined limit; it helps users stay within bounds before they submit.",
      },
      {
        guidance: true,
        description: "Keep Return a line break in a multi-line field. Relabel it with enterKeyHint (send, done) only when your own Enter handling does what the label says.",
      },
      {
        guidance: true,
        description: "Use the status prop to surface validation feedback inline: show success when input is valid, warning for soft limits, and error for hard failures.",
      },
      {
        guidance: true,
        description: "Add a description or placeholder to clarify expected content, like \"Describe the issue in detail,\" but never rely on placeholder alone as the only label.",
      },
      {
        guidance: false,
        description: "Avoid using TextArea for short, single-line values like names or emails; use TextInput instead.",
      },
      {
        guidance: false,
        description: "Don't rely solely on placeholder text to communicate the purpose of the field; placeholders disappear on focus and are not accessible labels.",
      },
      {
        guidance: false,
        description: "Don't show a status message without also setting the status type; the colored border and icon are what draw the user's attention to the message.",
      },
      {
        guidance: false,
        description: "Don't wrap a disabled TextArea in Tooltip to explain why it's disabled. Use the disabledMessage prop, which attaches the reason to the field itself.",
      },
    ],
  },
  props: [
    {
      name: "label",
      type: "string",
      description: "Label text for the textarea. Always rendered for accessibility.",
      required: true,
    },
    {
      name: "value",
      type: "string",
      description: "Current value of the textarea.",
      required: true,
    },
    {
      name: "onChange",
      type: "(value: string) => void",
      description: "Callback fired when the textarea value changes.",
    },
    {
      name: "isLabelHidden",
      type: "boolean",
      description: "Visually hides the label while keeping it accessible to screen readers.",
      default: "false",
    },
    {
      name: "description",
      type: "string",
      description: "Helper text displayed between the label and textarea.",
    },
    {
      name: "isOptional",
      type: "boolean",
      description: "Displays an \"Optional\" indicator next to the label. Mutually exclusive with isRequired.",
      default: "false",
    },
    {
      name: "isRequired",
      type: "boolean",
      description: "Displays a \"Required\" indicator next to the label and sets aria-required. Mutually exclusive with isOptional.",
      default: "false",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "Disables the textarea, preventing interaction.",
      default: "false",
    },
    {
      name: "isReadOnly",
      type: "boolean",
      description: "Makes the textarea read-only: the value is shown at full opacity and still submits with the form, but cannot be edited. Unlike isDisabled, a read-only textarea is not dimmed and keeps its form value. isDisabled takes precedence when both are set.",
      default: "false",
    },
    {
      name: "disabledMessage",
      type: "string",
      description: "Explains why the textarea is disabled. With isDisabled, shows a tooltip and keeps the textarea focusable (the field becomes read-only). Use this instead of wrapping a disabled TextArea in Tooltip, so the reason is attached to the field itself.",
    },
    {
      name: "isLoading",
      type: "boolean",
      description: "Puts the textarea in a loading state, showing a spinner inside the input.",
      default: "false",
    },
    {
      name: "placeholder",
      type: "string",
      description: "Placeholder text shown when the textarea is empty.",
    },
    {
      name: "rows",
      type: "number",
      description: "Number of visible text rows.",
      default: "3",
    },
    {
      name: "maxLength",
      type: "number",
      description: "Maximum number of characters allowed, counted as user-perceived characters: an emoji or flag sequence counts as one. When set, a character counter (current/max) is displayed inside the input container, anchored to the bottom-right beneath the text. Does not enforce the limit natively; when exceeded the counter turns red and shows a warning icon (a non-color cue), and screen-reader users hear the remaining/over-limit count announced. Consumers validating the limit should count with characterCount (exported from the package) so enforcement matches the displayed count.",
    },
    {
      name: "status",
      type: "{type: 'warning' | 'error' | 'success'; message?: string}",
      description: "Status indicator that applies a colored border and icon. An optional message is displayed in a floating box below the textarea.",
    },
    {
      name: "statusVariant",
      type: "'attached' | 'detached' | 'tooltip'",
      description: "How the status message is placed relative to the input. attached overlaps directly below the input (bordered treatment); detached floats below as a separate element with spacing; tooltip hides the message box and surfaces it in a tooltip on the status icon.",
      default: "'attached'",
    },
    {
      name: "labelTooltip",
      type: "string",
      description: "Tooltip text displayed in an info icon at the end of the label.",
    },
    {
      name: "startIcon",
      type: "IconName",
      description: "Icon component rendered inside the leading edge of the textarea wrapper. See `astryx docs icons` for valid semantic names.",
    },
    {
      name: "hasAutoFocus",
      type: "boolean",
      description: "Automatically focuses the textarea on mount.",
      default: "false",
    },
    {
      name: "size",
      type: "'sm' | 'md' | 'lg'",
      description: "Size of the textarea, affecting internal padding. Height is controlled by rows, not size.",
      default: "'md'",
    },
    {
      name: "onFocus",
      type: "() => void",
      description: "Callback fired when the textarea receives focus.",
    },
    {
      name: "onBlur",
      type: "() => void",
      description: "Callback fired when the textarea loses focus.",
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
