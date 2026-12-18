// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "TextInput",
  displayName: "Text Input",
  import: "@astryxdesign/react-native",
  category: "Form Controls",
  keywords: [
    "textinput",
    "textfield",
    "input",
    "search",
    "clearable",
    "prefix",
    "suffix",
    "adornment",
    "validation",
  ],
  usage: {
    description: "TextInput collects short-form text like names, emails, or search queries. Use it for single-line values where the expected input is brief. Pair it with validation status to guide users through required or formatted fields.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- disabledMessage shows on a long press of the field and is the accessibility hint; core shows it on hover/keyboard focus.\n- The label tooltip and a `statusVariant=\"tooltip\"` message open on a tap of their icon (the library’s Tooltip); screen readers get the tooltip words as a separate element after the trigger.\n- Tapping the label does not focus the field (React Native has no label-for tap relation); a tap anywhere on the box does.\n- React Native 0.88 has no error state for a text field (Android’s content-invalid / setError, iOS has none either), so an error is its message and the word “invalid” in the field’s name. On Android the field is labelled (accessibilityLabelledBy) by its visible label, which stays in the accessibility tree and carries the whole name, because TalkBack reads an edit field’s text before its content description; that it now speaks the name was not heard on a device.\n- The visible placeholder is a library Text over the empty input (one line, ending in an ellipsis when it does not fit), so it grows with the text size; typed text is the RN TextInput’s own and grows by React Native’s text-size multiplier, because RN 0.88 TextInput takes no dynamicTypeRamp (iOS follows the content-size multiplier, not the body ramp library Text uses). Not measured on a device.\n- The focus ring shows only when focus did not follow a touch in the box (a hardware keyboard, a screen reader, hasAutoFocus); a touch that starts on the box but turns into a scroll leaves the next focus of that field without the ring. Any focus draws the accent border.\n\nNative additions: native presentation.",
    bestPractices: [
      {
        guidance: true,
        description: "Always provide a visible label so users know what the field is for. Only hide the label when surrounding context makes it obvious, like a search bar with a magnifying-glass icon.",
      },
      {
        guidance: true,
        description: "Use validation status with a message to explain what went wrong: \"Email must include @\" is better than just turning the border red.",
      },
      {
        guidance: true,
        description: "Size the input to match the expected content length so users can gauge how much to type: small for zip codes, medium for names, large for URLs.",
      },
      {
        guidance: true,
        description: "Add a clear button for search and filter inputs so users can quickly reset without selecting all text.",
      },
      {
        guidance: true,
        description: "Tell a touch keyboard what the field holds: `type=\"email\"`, `\"tel\"` or `\"url\"` for those values, `inputMode=\"numeric\"` for digits that are not a number (a one-time code), `enterKeyHint` for what Return does (Search, Send, Next).",
      },
      {
        guidance: false,
        description: "Don't use placeholder text as a replacement for a label; placeholders disappear on focus and are not reliably read by screen readers.",
      },
      {
        guidance: false,
        description: "Don't use TextInput for multi-line content like comments or descriptions; use TextArea instead.",
      },
      {
        guidance: false,
        description: "Don't mark every field as required; only flag mandatory fields so users are not overwhelmed by validation errors.",
      },
      {
        guidance: false,
        description: "Don't wrap a disabled TextInput in Tooltip to explain why it's disabled. Use the disabledMessage prop, which attaches the reason to the field itself.",
      },
    ],
  },
  props: [
    {
      name: "type",
      type: "'text' | 'password' | 'email' | 'search' | 'tel' | 'url'",
      description: "The input type. `email`, `tel` and `url` also bring up the matching touch keyboard (email, phone pad, URL); `search` makes the field a search box (pair it with `enterKeyHint=\"search\"` for a Search key on iOS; Chrome on Android shows one for `type=\"search\"` alone). Native values: `text` is the web's `\"text\"`, `password` is the web's `\"password\"`, `email` is the web's `\"email\"`, `search` is the web's `\"search\"`, `tel` is the web's `\"tel\"`, `url` is the web's `\"url\"`.",
      default: "'text'",
    },
    {
      name: "label",
      type: "string",
      description: "Label text for the input: always rendered for accessibility.",
      required: true,
    },
    {
      name: "value",
      type: "string",
      description: "Current value of the input.",
      required: true,
    },
    {
      name: "onChange",
      type: "(value: string) => void",
      description: "Callback fired when the input value changes.",
    },
    {
      name: "size",
      type: "'sm' | 'md' | 'lg'",
      description: "Size variant of the input.",
      default: "'md'",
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
      description: "Description text displayed between the label and input.",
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
      description: "Displays a \"Required\" indicator next to the label and announces it as required. Mutually exclusive with isOptional.",
      default: "false",
    },
    {
      name: "onEnter",
      type: "() => void",
      description: "Called when the touch keyboard’s Return key submits the field.",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "Disables the input, preventing interaction and dimming the element.",
      default: "false",
    },
    {
      name: "isReadOnly",
      type: "boolean",
      description: "Makes the input read-only: the value is shown at full opacity and still submits with the form, but cannot be edited. Unlike isDisabled, a read-only input is not dimmed and keeps its form value. isDisabled takes precedence when both are set.",
      default: "false",
    },
    {
      name: "disabledMessage",
      type: "string",
      description: "Explains why the input is disabled. With isDisabled, shows a tooltip and keeps the input focusable (the field becomes read-only). Use this instead of wrapping a disabled TextInput in Tooltip, so the reason is attached to the field itself.",
    },
    {
      name: "isLoading",
      type: "boolean",
      description: "Puts the input in a loading state, showing a spinner and announcing it as busy.",
      default: "false",
    },
    {
      name: "placeholder",
      type: "string",
      description: "Placeholder text shown when the input is empty.",
    },
    {
      name: "labelTooltip",
      type: "string",
      description: "Tooltip text displayed in an info icon at the end of the label.",
    },
    {
      name: "startIcon",
      type: "IconName",
      description: "SVG icon component displayed at the start of the input. See `astryx docs icons` for valid semantic names.",
    },
    {
      name: "status",
      type: "{type: 'error' | 'warning' | 'success'; message?: string}",
      description: "Validation status: applies a colored border and status icon. If message is provided, displays a floating message below the input. Error type also marks it invalid for screen readers.",
    },
    {
      name: "statusVariant",
      type: "'attached' | 'detached' | 'tooltip'",
      description: "How the status message is placed relative to the input. attached overlaps directly below the input (bordered treatment); detached floats below as a separate element with spacing; tooltip hides the message box and surfaces it in a tooltip on the status icon.",
      default: "'attached'",
    },
    {
      name: "hasClear",
      type: "boolean",
      description: "Shows a clear (×) button when the input has a value. Pressing it clears the value and returns focus to the input.",
      default: "false",
    },
    {
      name: "hasAutoFocus",
      type: "boolean",
      description: "Automatically focuses the input on mount.",
      default: "false",
    },
    {
      name: "onFocus",
      type: "() => void",
      description: "Called when the field gains focus, however it came: a touch, a screen reader's activation, a hardware keyboard, hasAutoFocus or the ref's focus().",
    },
    {
      name: "onBlur",
      type: "() => void",
      description: "Called when the field loses focus.",
    },
    {
      name: "presentation",
      type: "'default' | 'native' | 'adaptive-native'",
      description: "Which control draws the text box. 'default': the Astryx field. 'native': the operating system's text field (UITextField in the rounded style on iOS, a Material 3 outlined text field on Android), falling back to the Astryx field with a development warning where no native host is available. 'adaptive-native': the system field where the platform host is present, else the Astryx field. Omitted: the provider's nativePresentation decides, else 'default'. The label stays above and the description and status message below in Astryx's type; the system box draws the value, placeholder, keyboard, clear button and status colour its own way.",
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
      label: "Text field",
      code: `
import {TextInput} from '@astryxdesign/react-native';

<TextInput
  label="Full name"
  placeholder="First and last name"
  value=""
  onChange={setValue}
/>
`,
    },
    {
      label: "Search with a clear button",
      code: `
import {TextInput} from '@astryxdesign/react-native';

<TextInput
  label="Search orders"
  isLabelHidden
  placeholder="Search by order or customer"
  startIcon="search"
  hasClear
  value="invoices"
/>
`,
    },
    {
      label: "Focus and blur",
      code: `
import {TextInput} from '@astryxdesign/react-native';

<TextInput
  label="Search Maps"
  isLabelHidden
  placeholder="Search Maps"
  startIcon="search"
  value=""
  description="Not focused"
  onChange={setValue}
  onFocus={handleFocus}
  onBlur={handleBlur}
/>
`,
    },
    {
      label: "Email and password",
      code: `
import {TextInput, VStack} from '@astryxdesign/react-native';

<VStack
  gap={3}
>
  <TextInput
    type="email"
    label="Email"
    placeholder="you@example.com"
    value=""
    onChange={setValue}
  />
  <TextInput
    type="password"
    label="Password"
    value="correct horse"
    onChange={setValue}
    isRequired
  />
</VStack>
`,
    },
    {
      label: "Sizes",
      code: `
import {TextInput, VStack} from '@astryxdesign/react-native';

<VStack
  gap={3}
>
  <TextInput
    size="sm"
    label="Postal code"
    value=""
    onChange={setValue}
  />
  <TextInput
    size="md"
    label="City"
    value=""
    onChange={setValue}
  />
  <TextInput
    size="lg"
    label="Website"
    value=""
    onChange={setValue}
  />
</VStack>
`,
    },
  ],
};
