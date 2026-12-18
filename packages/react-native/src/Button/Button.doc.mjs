// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "Button",
  displayName: "Button",
  import: "@astryxdesign/react-native",
  group: "Button",
  category: "Action",
  keywords: [
    "button",
    "btn",
    "cta",
    "submit",
    "action",
    "loading",
    "primary",
    "secondary",
    "ghost",
    "destructive",
    "danger",
  ],
  usage: {
    description: "Button triggers an action when pressed. Use it for form submissions, confirmations, navigation, or any interaction that needs a clear call to action.\n\nOn React Native (iOS and Android): it matches the web component.\n\nDifferences from the web component:\n- Not offered here: `isIconOnly` (web only).\n\nNative additions: native presentation, glass surface.",
    bestPractices: [
      {
        guidance: true,
        description: "Reserve primary for the single most important action in the view. Use secondary or ghost for everything else based on emphasis.",
      },
      {
        guidance: true,
        description: "Write labels that describe the action (\"Save changes\", \"Delete account\", \"Send invite\"), not vague labels like \"OK\" or \"Press here\".",
      },
      {
        guidance: true,
        description: "Show a loading state for actions that take time, like saving or submitting, so the user knows it is working.",
      },
      {
        guidance: true,
        description: "Always provide a label for icon-only buttons so screen readers can announce what the button does. Add a tooltip for sighted users.",
      },
      {
        guidance: true,
        description: "For a dedicated icon-only button, use IconButton. It is a separate component.",
      },
      {
        guidance: false,
        description: "Place more than one primary button in the same view; this dilutes the visual hierarchy.",
      },
      {
        guidance: false,
        description: "Use the destructive variant without a confirmation step for irreversible actions like deleting data.",
      },
      {
        guidance: false,
        description: "Use a button for navigation. If it only takes the user to another page, use a link instead. Buttons are for actions like saving, deleting, or submitting.",
      },
      {
        guidance: false,
        description: "On the web, core paints a touch press on a layer behind Button's content, so styles given to that layer merge into the press while it shows. At rest Button adds nothing there. Style a child element instead.",
      },
    ],
  },
  props: [
    {
      name: "label",
      type: "string",
      description: "Accessible label. Rendered as visible text by default.",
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
      type: "'sm' | 'md' | 'lg'",
      description: "Size variant.",
      default: "'md'",
    },
    {
      name: "elevation",
      type: "'none' | 'low' | 'med' | 'high'",
      description: "Resting shadow depth for floating buttons (e.g. a FAB). `none` is the default flat button; `low`/`med`/`high` map to the shadow token scale. Ignored inside a ButtonGroup, where elevation is owned by the group.",
      default: "'none'",
    },
    {
      name: "isLoading",
      type: "boolean",
      description: "Shows a loading spinner and blocks re-activation while staying focusable. Announces \"Loading\" via a live region.",
      default: "false",
    },
    {
      name: "isInterruptible",
      type: "boolean",
      description: "Keep the button pressable while it is loading: the spinner still shows, but presses still land. Core pairs this with clickAction, which is not offered here, to interrupt an action in flight.",
      default: "false",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "Disables the button. It stays focusable while disabled and is announced as disabled.",
      default: "false",
    },
    {
      name: "icon",
      type: "IconName",
      description: "Icon name drawn before the label text: sm for sm and md buttons, md for lg buttons.",
    },
    {
      name: "width",
      type: "'content' | 'fill'",
      description: "Width of the button. 'fill' takes the container's width. By default the button sizes to its content, never grows past its container, and truncates its label with an ellipsis when a row is too narrow; the full label stays the accessible name; icon-only buttons stay square. Native values: `content` is the web's `\"auto\"`, `fill` is the web's `\"100%\"`.",
    },
    {
      name: "tooltip",
      type: "string",
      description: "Tooltip text.",
    },
    {
      name: "onClick",
      type: "() => void",
      description: "Press handler.",
    },
    {
      name: "href",
      type: "string",
      description: "When provided, makes the button a link. The destination follows the shared navigation rule described on the Link `href` prop.",
    },
    {
      name: "aria-expanded",
      type: "boolean",
      description: "The web's aria-expanded: whether the menu or popover this button opens is showing. Screen readers hear expanded or collapsed (on iOS the button also says collapsed while closed, which React Native's view does not say). DropdownMenu's renderTrigger hands it, so `renderTrigger={props => <IconButton icon=\"moreHorizontal\" label=\"More\" {...props} />}` says the menu's state; for a menu or popover the app opens itself, pass its open state. Leave it undefined for an ordinary button. Inside an AppHeader, the header decides how the button is drawn and what it says. A trigger with aria-expanded or aria-haspopup always draws the Astryx button (presentation native carries no expanded state or popup hint).",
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
      name: "presentation",
      type: "'default' | 'native' | 'adaptive-native'",
      description: "Which control draws the button. 'default': the Astryx button. 'native': the operating system's button (UIButton with a system configuration on iOS, a Material 3 button on Android), falling back to the Astryx button with a development warning where no native host is available. 'adaptive-native': the system button where the platform host is present, else the Astryx button. Omitted: the provider's nativePresentation decides, else 'default'. The props keep their meaning; the system button draws them its own way, without tooltips, theme component overrides or group seams.",
    },
    {
      name: "accessibilityLabel",
      type: "string",
      description: "The spoken name, in place of the label (React Native's accessibilityLabel): VoiceOver and TalkBack read it instead. Use it to tell apart buttons with the same visible words (two Approve buttons: \"Approve Ana's request\"). Voice Control users say the words they see, so keep the visible label in it, at its start (WCAG 2.5.3, Label in Name); a development warning names one that leaves them out.",
    },
    {
      name: "accessibilityHint",
      type: "string",
      description: "What pressing does, spoken after the name (React Native's accessibilityHint), in place of the hint the tooltip gives. Keep it short; it does not name the control.",
    },
    {
      name: "isPressed",
      type: "boolean",
      description: "Makes the button a toggle and says whether it is pressed (core ToggleButton): pressed draws ToggleButton’s pressed fill, and screen readers hear a toggle that is on or off. Leave it undefined for an ordinary button. A toggle always draws the Astryx button (presentation native has no pressed state).",
    },
    {
      name: "surface",
      type: "'default' | 'glass'",
      description: "What the button sits on, as IconButton's surface. 'default': the variant's own fill (core). 'glass': a capsule on the platform's glass material (iOS 26 Liquid Glass where the engine has it, the same glass as IconButton surface='glass'; a translucent fill with a rim otherwise; the opaque surface under Reduce Transparency), at least the touch target tall, its words (and optional leading icon) never cut: it grows with the text. `primary` tints the glass with the accent. For a labelled control that floats over content or media.",
    },
    {
      name: "onPressedChange",
      type: "(isPressed: boolean) => void",
      description: "Called with the next pressed state when a toggle is activated (core ToggleButton), before onClick.",
    },
  ],
  examples: [
    {
      label: "Primary action",
      code: `
import {Button} from '@astryxdesign/react-native';

<Button label="Press me" />
`,
    },
    {
      label: "Variants",
      code: `
import {Button, HStack} from '@astryxdesign/react-native';

<HStack
  gap={2}
  wrap="wrap"
>
  <Button label="Primary" variant="primary" />
  <Button label="Secondary" variant="secondary" />
  <Button label="Ghost" variant="ghost" />
  <Button label="Delete" variant="destructive" />
</HStack>
`,
    },
    {
      label: "Sizes with a leading icon",
      code: `
import {Button, HStack} from '@astryxdesign/react-native';

<HStack
  gap={2}
  vAlign="center"
  wrap="wrap"
>
  <Button
    icon="upload"
    variant="secondary"
    label="Upload sm"
    size="sm"
  />
  <Button
    icon="upload"
    variant="secondary"
    label="Upload md"
    size="md"
  />
  <Button
    icon="upload"
    variant="secondary"
    label="Upload lg"
    size="lg"
  />
</HStack>
`,
    },
    {
      label: "Opens a link",
      code: `
import {Button} from '@astryxdesign/react-native';

<Button
  label="Read the guide"
  href="https://example.com/guide"
  variant="ghost"
  icon="externalLink"
/>
`,
    },
    {
      label: "Raised (elevation)",
      code: `
import {Button} from '@astryxdesign/react-native';

<Button
  label="Compose"
  variant="primary"
  icon="menu"
  elevation="med"
/>
`,
    },
    {
      label: "Actions in narrow rows",
      code: `
import {Button, HStack, Heading, IconButton, StackItem, VStack} from '@astryxdesign/react-native';

<VStack
  gap={4}
  padding={4}
>
  <HStack gap={2} vAlign="center">
    <StackItem size="static">
      <Heading level={4}>Review</Heading>
    </StackItem>
    <Button
      label="Request review from the design team"
      size="sm"
    />
    <IconButton
      label="More review options"
      icon="moreHorizontal"
      variant="ghost"
      size="sm"
    />
  </HStack>
  <HStack gap={2} hAlign="end">
    <StackItem size="static">
      <Button label="Cancel" variant="secondary" />
    </StackItem>
    <Button
      label="Send invitations to all 12 reviewers"
      variant="primary"
    />
  </HStack>
</VStack>
`,
    },
  ],
};
