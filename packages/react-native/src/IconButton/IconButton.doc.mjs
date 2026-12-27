// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// own types, its web-derived words against their reviews, and that its examples compile for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "IconButton",
  displayName: "Icon Button",
  import: "@astryxdesign/react-native",
  group: "Button",
  category: "Action",
  keywords: [
    "icon-button",
    "icon",
    "button",
    "toolbar",
    "action",
    "compact",
  ],
  usage: {
    description: "A button that shows only an icon with no visible text. Use IconButton in toolbars, table rows, and compact UI where space is tight and the icon is universally understood.\n\nOn React Native (iOS and Android): it matches the web component.",
    bestPractices: [
      {
        guidance: true,
        description: "Make the label specific: a trash icon labeled \"Delete conversation\" is clearer than just \"Delete\" for screen readers.",
      },
      {
        guidance: true,
        description: "Add a tooltip: even a gear icon can mean Settings, Preferences, or Configure.",
      },
      {
        guidance: true,
        description: "Use ghost in toolbars and dense areas to reduce visual clutter.",
      },
      {
        guidance: false,
        description: "Use IconButton if the action isn't obvious from the icon alone; use Button with text.",
      },
      {
        guidance: false,
        description: "Skip the tooltip; label only reaches screen readers, sighted users need the long-press hint.",
      },
    ],
  },
  props: [
    {
      name: "label",
      type: "string",
      description: "Accessible label. Used as the accessibility label (not rendered as visible text).",
      required: true,
    },
    {
      name: "icon",
      type: "IconName | React.ReactElement",
      description: "Icon element rendered inside the button. An Astryx Icon with no explicit size defaults to sm for sm/md buttons and md for lg buttons.",
      required: true,
    },
    {
      name: "variant",
      type: "'primary' | 'secondary' | 'ghost' | 'destructive'",
      description: "Visual style variant.",
      default: "'secondary'",
    },
    {
      name: "size",
      type: "'sm' | 'md' | 'lg' | 'xl'",
      description: "Size variant.",
      default: "'md'",
    },
    {
      name: "elevation",
      type: "'none' | 'low' | 'med' | 'high'",
      description: "Resting shadow depth. The most common FAB shape is an icon-only button, so raise it with `low`/`med`/`high` for a floating action button. `none` is the default flat button.",
      default: "'none'",
    },
    {
      name: "isLoading",
      type: "boolean",
      description: "Shows a loading spinner and blocks re-activation while staying focusable.",
      default: "false",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "Disables the button. It stays focusable while disabled and is announced as disabled.",
      default: "false",
    },
    {
      name: "tooltip",
      type: "string",
      description: "Tooltip text. It also describes the button, unless it repeats the button's accessible name.",
    },
    {
      name: "onClick",
      type: "() => void",
      description: "Standard press handler.",
    },
    {
      name: "isInterruptible",
      type: "boolean",
      description: "Keeps the button pressable while isLoading: the spinner still shows, but the button is not disabled, so a second press reaches onPress and can interrupt the action in flight. Use it for interruptible actions, not fire-once actions (submit, save, pay).",
      default: "false",
    },
    {
      name: "width",
      type: "'content' | 'fill'",
      description: "Width of the button. 'fill' takes the container's width. Without it the button keeps its icon-only aspect, square by default; with it the button takes that width. Native values: `content` is the web's `\"auto\"`, `fill` is the web's `\"100%\"`.",
    },
    {
      name: "href",
      type: "string",
      description: "When provided, renders the button as a link.",
    },
    {
      name: "aria-expanded",
      type: "boolean",
      description: "The web's aria-expanded: whether the menu or popover this button opens is showing. Screen readers hear expanded or collapsed (on iOS the button also says collapsed while closed, which React Native's view does not say). DropdownMenu's renderTrigger hands it, so `renderTrigger={props => <IconButton icon=\"moreHorizontal\" label=\"More\" {...props} />}` says the menu's state; for a menu or popover the app opens itself, pass its open state. Leave it undefined for an ordinary button. Inside an AppHeader, the header decides how the button is drawn and what it says.",
    },
    {
      name: "aria-haspopup",
      type: "'menu' | 'dialog'",
      description: "The web's aria-haspopup: what pressing opens. 'menu' gives the hint \"Menu\" (React Native has no popup attribute, so the hint says it) unless the button has its own hint (the menu word comes before a tooltip's words); 'dialog' gives none. DropdownMenu's renderTrigger hands it. Inside an AppHeader, the header decides how the button is drawn and what it says.",
    },
    {
      name: "onPress",
      type: "() => void",
      description: "Called on a press: React Native's name for `onClick`, which it equals (use either). When both are given, `onPress` runs and `onClick` does not.",
    },
    {
      name: "accessibilityLabel",
      type: "string",
      description: "The spoken name, in place of the label (React Native's accessibilityLabel): VoiceOver and TalkBack read it instead. Use it to tell apart buttons with the same visible words (two Approve buttons: \"Approve Ana's request\"). Voice Control users say the words they see, so keep the visible label in it, at its start (WCAG 2.5.3, Label in Name); a development warning names one that leaves them out.",
    },
    {
      name: "accessibilityHint",
      type: "string",
      description: "What pressing does, spoken after the name (React Native's accessibilityHint), in place of the hint the tooltip gives. Keep it short; it does not name the control. Same as `hint`, which it overrides.",
    },
    {
      name: "isPressed",
      type: "boolean",
      description: "Makes the button a toggle and says whether it is pressed (core ToggleButton). Pressed draws ToggleButton’s pressed fill and the pressed icon; a ghost toggle with a pressed icon keeps no fill, so a bare glyph (Like, Save) carries the state. Leave it undefined for a plain action.",
    },
    {
      name: "onPressedChange",
      type: "(isPressed: boolean) => void",
      description: "Called with the next pressed state when a toggle is activated (core ToggleButton), before onClick.",
    },
    {
      name: "pressedIcon",
      type: "IconName | React.ReactElement",
      description: "Icon shown while pressed, typically the filled version of `icon` (core ToggleButton). An icon name or a React element.",
    },
    {
      name: "count",
      type: "number",
      description: "A number drawn beside the icon, inside the same press target, and read after the label (\"Like, 12\"); 0 or undefined draws none. Formatted for the locale.",
    },
    {
      name: "countLabel",
      type: "string",
      description: "The words drawn and read in place of the formatted count (a compact \"1.2K\"). Only with `count`.",
    },
    {
      name: "surface",
      type: "'default' | 'glass' | 'muted'",
      description: "What the button sits on. 'default': the variant's own fill (core). 'glass': a circle on the platform's glass material (iOS 26 Liquid Glass where the engine has it; a translucent fill otherwise; the opaque surface under Reduce Transparency), at least the touch target (44 pt; `xl` 48 pt) with a md glyph (`lg`: the 32 dp glyph frame, a sheet Close's xmark; `xl`: lg); on iOS one size at every text size, as the system's glass buttons, with the large content viewer — for controls that float over content or media. `primary` tints the glass with the accent. Place it with `useFloatingInsets()`. 'muted': a 30 pt filled circle for a sheet (the muted fill, or a light overlay where muted is faint on the sheet, as in Neutral dark; Increase Contrast adds a strong edge) with a 16 pt glyph in the secondary icon colour and a 44 pt touch target (keep its container unclipped so the target reaches) — a sheet title bar's close; on iOS one size at every text size.",
    },
    {
      name: "isCountVisible",
      type: "boolean",
      description: "Whether the count is drawn beside the icon (default true). False keeps it in the spoken name (\"Comments, 2\") without drawing it: a glyph in a navigation bar whose count must not push the title. Only with `count`.",
    },
    {
      name: "hint",
      type: "string",
      description: "What pressing does, read after the name by a screen reader (the accessibility hint), when the label alone does not say it (\"Opens the comments\"). Unset: the tooltip, if it says more than the label.",
    },
  ],
  examples: [
    {
      label: "Close",
      code: `
import {IconButton} from '@astryxdesign/react-native';

<IconButton label="Close" icon="close" tooltip="Close" />
`,
    },
    {
      label: "Ghost toolbar",
      code: `
import {HStack, IconButton} from '@astryxdesign/react-native';

<HStack
  gap={1}
  vAlign="center"
>
  <IconButton
    variant="ghost"
    size="sm"
    label="Copy link"
    icon="copy"
    tooltip="Copy link"
  />
  <IconButton
    variant="ghost"
    size="sm"
    label="Filter results"
    icon="funnel"
    tooltip="Filter"
  />
  <IconButton
    variant="ghost"
    size="sm"
    label="More options"
    icon="moreHorizontal"
    tooltip="More"
  />
</HStack>
`,
    },
    {
      label: "Variants and sizes",
      code: `
import {HStack, IconButton, Text, VStack} from '@astryxdesign/react-native';

<VStack
  gap={2}
>
  <Text type="supporting" color="secondary">Variants</Text>
  <HStack gap={2} vAlign="center">
    <IconButton
      icon="check"
      label="Approve"
      variant="primary"
    />
    <IconButton
      icon="check"
      label="Approve"
      variant="secondary"
    />
    <IconButton icon="check" label="Approve" variant="ghost" />
    <IconButton
      icon="check"
      label="Approve"
      variant="destructive"
    />
  </HStack>
  <Text type="supporting" color="secondary">Sizes</Text>
  <HStack gap={2} vAlign="center">
    <IconButton icon="check" label="Approve" size="sm" />
    <IconButton icon="check" label="Approve" size="md" />
    <IconButton icon="check" label="Approve" size="lg" />
  </HStack>
</VStack>
`,
    },
    {
      label: "Floating action (elevation)",
      code: `
import {IconButton, Text} from '@astryxdesign/react-native';

<>
  <Text>Ada Park</Text>
  <Text>Sam Li</Text>
  <Text>Team lunch</Text>
  <IconButton
    label="New message"
    icon="compose"
    variant="primary"
    size="lg"
    elevation="high"
  />
</>
`,
    },
    {
      label: "Like and Save (toggle)",
      code: `
import {HStack, Icon, IconButton} from '@astryxdesign/react-native';

<HStack
  gap={1}
  vAlign="center"
>
  <IconButton
    variant="ghost"
    label="Like"
    icon="heart"
    pressedIcon={<Icon icon="heartFill" color="error" />}
    isPressed={false}
    onPressedChange={setIsPressed}
  />
  <IconButton
    variant="ghost"
    label="Save"
    icon="bookmark"
    pressedIcon="bookmarkFill"
    isPressed={false}
    onPressedChange={setState}
  />
</HStack>
`,
    },
    {
      label: "Engagement row with counts",
      code: `
import {Icon, IconButton, Toolbar} from '@astryxdesign/react-native';

<Toolbar
  label="Post actions"
  size="sm"
  gap={1}
  startContent={
    <>
      <IconButton
        variant="ghost"
        label="Like"
        icon="heart"
        count={12}
        pressedIcon={<Icon icon="heartFill" color="error" />}
        isPressed={false}
        onPressedChange={setIsPressed}
      />
      <IconButton
        variant="ghost"
        label="Reply"
        icon="comment"
        count={3}
      />
      <IconButton
        variant="ghost"
        label="Repost"
        icon="repeat"
        count={1250}
        countLabel="1.2K"
      />
      <IconButton
        variant="ghost"
        label="Share"
        icon="send"
        count={0}
      />
    </>
  }
/>
`,
    },
  ],
};
