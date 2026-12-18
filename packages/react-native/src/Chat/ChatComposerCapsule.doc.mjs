// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "ChatComposerCapsule",
  displayName: "Chat Composer Capsule",
  import: "@astryxdesign/react-native",
  group: "Chat",
  usage: {
    description: "The one-row message composer of Messages.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- Core ChatComposer has one arrangement (the input above a footer row); this is the one-row Messages arrangement of the same slots and context, so every ChatComposer prop keeps its name and meaning.\n- No glass on the field: fill, elevation and focus are ChatComposer’s on Android and iOS alike (a translucent field would need Reduce Transparency’s solid fallback).\n- No focus ring: React Native does not tell keyboard focus from touch focus, so the field shows no focus look on any focus (as Messages): no outline, no raise. Carries the default input’s gaps (no trigger menus, inline tokens, history recall or file intake).",
  },
  props: [
    {
      name: "onSubmit",
      type: "(value: string) => void",
      description: "Called when the user submits a message.",
      required: true,
    },
    {
      name: "onStop",
      type: "() => void",
      description: "Called when the user requests to stop generation.",
    },
    {
      name: "isStopShown",
      type: "boolean",
      description: "Whether the stop button is shown instead of the send button.",
      default: "false",
    },
    {
      name: "value",
      type: "string",
      description: "Controlled input value.",
    },
    {
      name: "onChange",
      type: "(value: string) => void",
      description: "Change handler for controlled mode.",
    },
    {
      name: "placeholder",
      type: "string",
      description: "Placeholder text shown when the input is empty.",
      default: "'Type a message...'",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "Disables the composer.",
      default: "false",
    },
    {
      name: "density",
      type: "'compact' | 'balanced' | 'spacious'",
      description: "Visual density.",
      default: "'balanced'",
    },
    {
      name: "elevation",
      type: "'none' | 'low'",
      description: "Elevation of the field: `low` (the default) a low shadow, `none` flat with a border. Either stays as it is while the input is focused: the field draws no focus look (core's ring is for keyboard focus only, which React Native cannot tell from touch focus; Messages changes nothing on focus).",
      default: "'low'",
    },
    {
      name: "drawer",
      type: "React.ReactNode",
      description: "Slot: collapsible drawer above the input row, inside the field: attachments, context chips, etc. Use ChatComposerDrawer.",
    },
    {
      name: "headerActions",
      type: "React.ReactNode",
      description: "Slot: left-aligned header actions (attach, mention buttons). Use icon-only size=\"sm\" buttons.",
    },
    {
      name: "headerContext",
      type: "React.ReactNode",
      description: "Slot: right-aligned contextual info in the header (context window usage, ProgressBar, supporting text).",
    },
    {
      name: "input",
      type: "React.ReactNode",
      description: "Slot: custom input element. Replaces the default input. Use ChatComposerInput for trigger menus/tokens, or wire any input (plain textarea, rich editor) to the composition contract via useChatComposerContext(): read value/onChange/onSubmit/canSend and register a focus control on inputControlRef so body-click-to-focus works.",
    },
    {
      name: "footerActions",
      type: "React.ReactNode",
      description: "Slot: actions leading the input inside the field's one row (core's footer actions: a model selector, etc).",
    },
    {
      name: "sendActions",
      type: "React.ReactNode",
      description: "Slot: actions before the send button, trailing inside the field's one row (a dictation button).",
    },
    {
      name: "sendButton",
      type: "React.ReactNode",
      description: "Slot: custom send button. Replaces the default send/stop button (sm here: a 28 pt circle at the default text size, its touch target kept at 44 pt).",
    },
    {
      name: "status",
      type: "{type: 'error' | 'warning'; message?: string}",
      description: "Status message rendered below (or above) the composer.",
    },
    {
      name: "statusPosition",
      type: "'top' | 'bottom'",
      description: "Where to render the status.",
      default: "'bottom'",
    },
    {
      name: "leadingAccessory",
      type: "React.ReactNode",
      description: "Content outside the field, 12 pt before it on its leading side (Messages' + button): centred on the one row and staying at the bottom as the field grows. Use a circular IconButton (`surface=\"glass\"`), named and with a hint: here it draws at the row's height (40 pt at the default text size, as Messages' +) and its touch target stays the platform's (44 pt iOS, 48 dp Android) through hitSlop.",
    },
  ],
  examples: [
    {
      label: "One-row capsule",
      code: `
import {ChatComposerCapsule, IconButton} from '@astryxdesign/react-native';

<ChatComposerCapsule
  leadingAccessory={
    <IconButton
      icon="plus"
      label="Add attachment"
      accessibilityHint="Opens photos and files to attach"
      surface="glass"
      variant="secondary"
      onClick={handleClick}
    />
  }
  placeholder="Message"
  value=""
  onChange={setValue}
  onSubmit={handleSubmit}
/>
`,
    },
    {
      label: "Drawer, header and dictation",
      code: `
import {ChatComposerCapsule, ChatComposerDrawer, ChatDictationButton, IconButton, ProgressBar, Token} from '@astryxdesign/react-native';

<ChatComposerCapsule
  leadingAccessory={<IconButton icon="plus" label="Add attachment" />}
  onSubmit={handleSubmit}
  drawer={
    <ChatComposerDrawer count={2} label="Attachments">
      <Token label="design-spec.pdf" onRemove={handleRemove} />
      <Token label="screenshot.png" onRemove={handleRemove} />
    </ChatComposerDrawer>
  }
  headerContext={<ProgressBar label="Context used" value={40} isLabelHidden />}
  sendActions={<ChatDictationButton size="sm" />}
/>
`,
    },
  ],
};
