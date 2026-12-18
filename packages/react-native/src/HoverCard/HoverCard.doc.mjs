// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "HoverCard",
  displayName: "Hover Card",
  import: "@astryxdesign/react-native",
  group: "HoverCard",
  category: "Overlay",
  keywords: [
    "hovercard",
    "hover card",
    "popover",
    "tooltip",
    "preview card",
    "flyout",
    "overlay",
    "hover popup",
  ],
  usage: {
    description: "HoverCard shows additional information when the user taps, points at or focuses a trigger element. Use it for profile cards, link summaries, or inline definitions where the user needs more context without navigating away.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- Position is measured when the card opens and when the trigger’s own layout changes; it does not follow a trigger an ancestor scrolls while open.\n- Without a LayerProvider the card draws in place beside the trigger (no flip, no clamp) and a tap outside does not close it.\n- focusTrigger \"auto\" opens on every focus of the trigger, as \"always\" does: React Native reports no keyboard-only (focus-visible) distinction.\n- Escape returns no focus to the trigger: its wrapper is not an element a screen reader can focus (the child control is), and the card holds no ref to that child, so the shared focus-return helper is not wired.",
    bestPractices: [
      {
        guidance: true,
        description: "Keep content supplementary; hover cards should enhance understanding without blocking the primary workflow.",
      },
      {
        guidance: true,
        description: "Provide a dashed underline on text triggers so users know a tap on it shows more.",
      },
      {
        guidance: true,
        description: "Use the hook API (useHoverCard) when you need more control over timing or placement.",
      },
      {
        guidance: true,
        description: "Leave touchTrigger on auto so a tap opens the card on triggers that do nothing else, and stays out of the way on triggers that perform an action.",
      },
      {
        guidance: false,
        description: "Place critical actions or required information inside a hover card; users may miss content that only appears on request.",
      },
      {
        guidance: false,
        description: "Use a hover card when a simple Tooltip or Popover would suffice.",
      },
      {
        guidance: false,
        description: "Use a HoverCard for content the user must interact with; it closes when a mouse or pen pointer leaves it, or on a tap outside it.",
      },
      {
        guidance: false,
        description: "Put the trigger inside a drawing. Lay the trigger over the drawing instead, and keep the drawing for shapes, edges and labels.",
      },
      {
        guidance: true,
        description: "Prefer placing HoverCard in a block context rather than inside a run of text, a heading, or a link.",
      },
    ],
  },
  props: [
    {
      name: "children",
      type: "React.ReactNode",
      description: "The trigger. Text children, a string or number or text written around an expression such as `Edited {when}`, are wrapped in a focusable inline span; holes such as `false` and `null` are ignored. With element children, HoverCard wires the first element, so that element does not need to accept a ref.",
    },
    {
      name: "content",
      type: "React.ReactNode",
      description: "Hover card content.",
      required: true,
    },
    {
      name: "placement",
      type: "'above' | 'below' | 'start' | 'end'",
      description: "Position relative to the anchor element. Logical: start/end resolve against the popover's own inherited direction (RTL mirrors).",
      default: "'above'",
    },
    {
      name: "alignment",
      type: "'start' | 'center' | 'end'",
      description: "Alignment along the placement axis. Logical: start/end resolve against the popover's own inherited direction (RTL mirrors).",
      default: "'center'",
    },
    {
      name: "delay",
      type: "number",
      description: "Show delay in milliseconds.",
      default: "300",
    },
    {
      name: "hideDelay",
      type: "number",
      description: "Hide delay in milliseconds.",
      default: "200",
    },
    {
      name: "focusTrigger",
      type: "'auto' | 'always' | 'never'",
      description: "When focus should open the hover card. auto opens when the trigger itself takes focus, or focus lands inside a trigger that is focusable at that moment, so a member of a focus group opens when focus reaches it.",
      default: "'auto'",
    },
    {
      name: "touchTrigger",
      type: "'auto' | 'tap' | 'none'",
      description: "What a tap does. auto opens on tap unless the trigger performs an action of its own (a button, link, or form control), whose tap belongs to the control; a disabled control that stays focusable performs none, so a tap on it opens its reason. tap always opens. none never opens on touch. A tap-opened card is dismissed by a tap outside it.",
      default: "'auto'",
    },
    {
      name: "isEnabled",
      type: "boolean",
      description: "Enables or disables the tap, pointer and focus triggers.",
      default: "true",
    },
    {
      name: "label",
      type: "string",
      description: "Accessible name for the hover card popup. When provided, the popup is announced as a dialog with this name; when omitted, it is an unnamed group.",
    },
    {
      name: "onOpenChange",
      type: "(isOpen: boolean) => void",
      description: "Callback fired when hover card visibility changes. Called with true when shown and false when hidden.",
    },
    {
      name: "isDefaultOpen",
      type: "boolean",
      description: "Whether the hover card should be shown on mount. Still dismissible.",
    },
    {
      name: "isOpen",
      type: "boolean",
      description: "Controlled open state. true holds the card open. false holds it closed. A controlled card answers Android back and the VoiceOver escape gesture by calling onOpenChange(false) without closing; it closes when you set isOpen to false, and focus inside the card then returns to the trigger.",
    },
  ],
  examples: [
    {
      label: "Text trigger",
      code: `
import {HoverCard, Text} from '@astryxdesign/react-native';

<HoverCard
  content={
    <Text type="body">
      Additional details about these words.
    </Text>
  }
  isOpen={false}
  onOpenChange={setIsOpen}
>
  Tap for details
</HoverCard>
`,
    },
    {
      label: "Profile card with an action",
      code: `
import {Button, Heading, HoverCard, Text} from '@astryxdesign/react-native';

<HoverCard
  label="Ada Lovelace"
  content={
    <>
      <Heading level={4}>Ada Lovelace</Heading>
      <Text type="supporting" color="secondary">
        Analyst · London
      </Text>
      <Button label="Follow" variant="primary" size="sm" />
    </>
  }
  isOpen={false}
  onOpenChange={setIsOpen}
>
  Ada Lovelace
</HoverCard>
`,
    },
    {
      label: "Element trigger that acts on its own",
      code: `
import {Button, HoverCard, Text} from '@astryxdesign/react-native';

<HoverCard
  touchTrigger="tap"
  content={<Text>Shared with 4 people.</Text>}
  isOpen={false}
  onOpenChange={setIsOpen}
>
  <Button label="Sharing" variant="secondary" />
</HoverCard>
`,
    },
  ],
};
