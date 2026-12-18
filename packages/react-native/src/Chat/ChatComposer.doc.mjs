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
    description: "A custom input in the input slot replaces the default input; the package does not export a hook that joins it to the composer's value and submission.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- No keyboard-only focus ring: React Native does not tell keyboard focus from touch focus, so the body raises (shadow.med) on any focus of the field and draws no ring.\n- The default input is ChatComposerInput and carries its gaps (no trigger menus, inline tokens, history recall or file intake).\n- The ref is a focus, blur and isFocused on the composer’s input (core’s ref is the body element). No hasAutoFocus of its own and no keyboard-avoiding region: a sheet still moves its own content above the keyboard.",
  },
  props: [
    {
      name: "onSubmit",
      type: "(value: string) => void",
      description: "onSubmit.",
      required: true,
    },
    {
      name: "onStop",
      type: "() => void",
      description: "onStop.",
    },
    {
      name: "isStopShown",
      type: "boolean",
      description: "isStopShown.",
      default: "false",
    },
    {
      name: "value",
      type: "string",
      description: "value.",
    },
    {
      name: "onChange",
      type: "(value: string) => void",
      description: "onChange.",
    },
    {
      name: "placeholder",
      type: "string",
      description: "placeholder.",
      default: "'Type a message...'",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "isDisabled.",
      default: "false",
    },
    {
      name: "density",
      type: "'compact' | 'balanced' | 'spacious'",
      description: "density.",
      default: "'balanced'",
    },
    {
      name: "elevation",
      type: "'none' | 'low'",
      description: "`low` (the default) keeps today's raised look: low at rest, bumping to med on any focus of the field. No focus ring is drawn: React Native does not tell keyboard focus from touch focus.",
      default: "'low'",
    },
    {
      name: "drawer",
      type: "React.ReactNode",
      description: "drawer.",
    },
    {
      name: "headerActions",
      type: "React.ReactNode",
      description: "headerActions.",
    },
    {
      name: "headerContext",
      type: "React.ReactNode",
      description: "headerContext.",
    },
    {
      name: "input",
      type: "React.ReactNode",
      description: "Use ChatComposerInput for trigger menus and tokens.",
    },
    {
      name: "footerActions",
      type: "React.ReactNode",
      description: "footerActions.",
    },
    {
      name: "sendActions",
      type: "React.ReactNode",
      description: "sendActions.",
    },
    {
      name: "sendButton",
      type: "React.ReactNode",
      description: "sendButton.",
    },
    {
      name: "status",
      type: "{type: 'error' | 'warning'; message?: string}",
      description: "status.",
    },
    {
      name: "statusPosition",
      type: "'top' | 'bottom'",
      description: "statusPosition.",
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
