// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "ChatComposer",
  displayName: "Chat Composer",
  import: "@astryxdesign/react-native",
  group: "Chat",
  usage: {
    description: "ChatComposer is the message-entry shell for a chat surface. It coordinates a controlled or uncontrolled draft, provides a default token-capable input and send/stop action, and arranges optional drawer, header, footer, and status content. Custom inputs and send controls can join the same value, submission, disabled, stop, and focus contract through useChatComposerContext().\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- No keyboard-only focus ring: React Native does not tell keyboard focus from touch focus, so the body raises (shadow.med) on any focus of the field and draws no ring.\n- The default input is ChatComposerInput and carries its gaps (no trigger menus, inline tokens, history recall or file intake).\n- The ref is a focus, blur and isFocused on the composer’s input (core’s ref is the body element). No hasAutoFocus of its own and no keyboard-avoiding region: a sheet still moves its own content above the keyboard.",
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
      description: "Resting elevation of the composer body. `low` (the default) keeps today's raised look: low at rest, bumping to med on hover / focus. `none` flattens it and draws a border. Keyboard focus in the editor adds the shared focus ring in either presentation; pointer focus does not add that ring.",
      default: "'low'",
    },
    {
      name: "drawer",
      type: "React.ReactNode",
      description: "Slot: collapsible drawer above the input: attachments, context chips, etc. Use ChatComposerDrawer.",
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
      description: "Slot: left-aligned footer actions (model selector, etc).",
    },
    {
      name: "sendActions",
      type: "React.ReactNode",
      description: "Slot: actions to the left of the send button.",
    },
    {
      name: "sendButton",
      type: "React.ReactNode",
      description: "Slot: custom send button. Replaces the default send/stop button.",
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
      description: "Content outside the composer body, on its leading side (Messages' + button): on the footer row's line here, centred on the one row in ChatComposerCapsule, and staying at the bottom as the body grows. Use a circular IconButton (`surface=\"glass\"`), named and with a hint; its touch target stays at least 44 pt.",
    },
  ],
  examples: [
    {
      label: "Composer with send and stop",
      code: `
import {ChatComposer} from '@astryxdesign/react-native';

<ChatComposer
  isStopShown={false}
  onSubmit={handleSubmit}
  onStop={handleStop}
/>
`,
    },
    {
      label: "Drawer, header, footer and send actions",
      code: `
import {Button, ChatComposer, ChatComposerDrawer, ChatDictationButton, IconButton, ProgressBar, Token} from '@astryxdesign/react-native';

<ChatComposer
  placeholder="Ask about the attached files…"
  value=""
  onChange={setValue}
  onSubmit={handleSubmit}
  drawer={
    <ChatComposerDrawer count={2} label="Attachments">
      <Token label="design-spec.pdf" onRemove={handleRemove} />
      <Token label="screenshot.png" onRemove={handleRemove} />
    </ChatComposerDrawer>
  }
  headerActions={
    <IconButton
      label="Attach a file"
      icon="upload"
      variant="ghost"
    />
  }
  headerContext={<ProgressBar label="Context used" value={40} isLabelHidden />}
  footerActions={<Button label="Model: Balanced" variant="ghost" />}
  sendActions={
    <ChatDictationButton
      isHiddenWhenUnsupported={false}
      size="sm"
    />
  }
/>
`,
    },
    {
      label: "A customised input in the input slot",
      code: `
import {ChatComposer, ChatComposerInput} from '@astryxdesign/react-native';

<ChatComposer
  onSubmit={handleSubmit}
  input={<ChatComposerInput maxRows={3} label="Reply" />}
/>
`,
    },
    {
      label: "Focus from code",
      code: `
import {Button, ChatComposer, VStack} from '@astryxdesign/react-native';

<VStack gap={2}>
  <Button
    label="Reply"
    variant="secondary"
    onClick={handleClick}
  />
  <ChatComposer
    placeholder="Write a comment…"
    ref={composer}
    onSubmit={handleSubmit}
  />
</VStack>
`,
    },
  ],
};
