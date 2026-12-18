// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "Item",
  displayName: "Item",
  import: "@astryxdesign/react-native",
  group: "Item",
  category: "Table & List",
  keywords: [
    "item",
    "list-item",
    "media-object",
    "row",
    "cell",
    "entity",
    "contact",
    "notification",
    "preview",
  ],
  usage: {
    description: "A single, flexible item primitive that unifies the \"start content + label + description + end content\" pattern across Astryx. Use it wherever you need a structured row: dropdown menus, selectors, contact lists, notifications, file lists, and activity feeds.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- Swipe actions are this library’s, not a platform list’s. With the platform package they run on its native swipe row (UI-thread pan, spring and slide-out driving Animated’s native driver; enclosing scroll views and iOS 26’s full-width back swipe wait for it, the screen-edge back swipe wins); without it they are drawn (responder handlers + Animated; arbitration through React Native’s responder negotiation and the gesture-ownership protocol). Simulator and emulator evidence only: the feel and the dp thresholds (core’s px numbers) are unverified on a device.\n- A resting row closes on an outside touch only under a LayerProvider (its touch feed); without one, only a touch on another swipe row, a vertical drag on the row, a tap on it or an entry closes it. A scroll that continues without a new touch (momentum) does not close it.\n- Swipe panels are hidden from assistive technology: the verbs are the row’s accessibility actions instead of core’s resting-open buttons. A row without onClick/href that has swipe actions becomes one element for them, so a control in its end content is not reached on its own.\n- Row press (useRowPressFeedback, core’s touch press model): on iOS the fill is `color.overlayPressed`, which in light mode reads lighter than UIKit’s list highlight (`systemGray4`; contrast 1.26 : 1 against 1.52 : 1 on Neutral’s surface; no token reaches it). A finger that leaves the row and comes back while still down paints again (Pressability re-activates; core keeps the gesture dead). A finger that travels past the touch slop (`space.s2`) during the onset cancels the pending highlight at its first move, so a scroll that starts slowly does not flash the row. Delay, cancel, flash and fade are test-renderer facts; their feel against a native list is unverified on a device.\n- density=\"table\" is ahead of core 0.7.17 (core stops at compact/balanced/spacious and sets no minimum height): text at `space.s4`, at least MIN_TOUCH_TARGET tall grown with the text size (uncapped). It approximates a UITableViewCell’s metrics from tokens; it is not a native table cell, and its match to UIKit at each Dynamic Type size is unmeasured.\n- ItemGlyph (the leading monogram or icon tile) is ahead of core 0.7.17, which has no glyph preset: a `backgroundMuted` tile in `radius.inner` sized from the label line, or with `tone` one of core’s colour pairs (`background<Tone>` with `text<Tone>`/`icon<Tone>`). A monogram abbreviates, so two names can share one; it is silent for screen readers. The tile is square with `radius.inner`, not a circle.\n- A StatusDot or Badge in a slot of a centred row keeps itself on the label’s first line: the row measures its height and its text’s top once a mark mounts, and the mark shifts by a transform, so it lands there one layout pass after mount. The shift assumes the mark is centred in its slot (alone, or in a centred HStack beside a chevron).\n- No armed state past the commit point (core marks it) and no haptic feedback (none in this library yet). The swipe frame clips the row, so the focus outline is cut at the row’s edges.\n\nNative additions: table density.",
    bestPractices: [
      {
        guidance: true,
        description: "Use named slots (startContent, label, description, endContent) for the common layout. These cover the 80% case.",
      },
      {
        guidance: true,
        description: "Use density=\"compact\" for menus and dense lists, \"balanced\" for standard rows, and \"spacious\" for roomier layouts.",
      },
      {
        guidance: true,
        description: "Set labelLines and descriptionLines to control truncation when content length varies.",
      },
      {
        guidance: true,
        description: "Use align=\"first-line\" when a wrapping label sits beside a small mark (a status dot, a radio, a timestamp) that belongs to its first line. Use align=\"start\" to line up the tops of a tall slot and the text.",
      },
      {
        guidance: true,
        description: "Give a swipe action a second home in the row (a menu or a button in endContent): the swipe is a touch accelerator, and a verb reachable only by swipe is unreachable for screen-reader users.",
      },
      {
        guidance: false,
        description: "Don't nest interactive elements (buttons, links) inside an interactive Item; it creates confusing focus and press targets.",
      },
      {
        guidance: false,
        description: "Don't use Item for navigation between views; use proper navigation components instead.",
      },
      {
        guidance: false,
        description: "Don't add read/unread or inbox-specific behavior directly; compose a thin wrapper like PreviewItem instead.",
      },
    ],
  },
  props: [
    {
      name: "label",
      type: "string",
      description: "Primary text identifying this item. Accepts string (auto-truncated) or ReactNode (for rich content).",
      required: true,
    },
    {
      name: "marker",
      type: "React.ReactNode",
      description: "Marker rendered before startContent as a direct flex child. Use for list bullets/counters that need custom baseline alignment.",
    },
    {
      name: "startContent",
      type: "React.ReactNode",
      description: "Content rendered before the label/description area, such as an icon, avatar, or checkbox.",
    },
    {
      name: "description",
      type: "React.ReactNode",
      description: "Secondary text: subtitle, description, or supporting info.",
    },
    {
      name: "endContent",
      type: "React.ReactNode",
      description: "Content rendered after the label/description area, such as badges, metadata, timestamps, or action buttons.",
    },
    {
      name: "align",
      type: "'center' | 'start' | 'first-line'",
      description: "Vertical alignment of start/end content slots. 'center' centers each slot on the whole text block; 'start' lines up slot tops with the text's top; 'first-line' centers each slot on the label's first line, so a small mark stays level with the first line of a wrapped label. A slot taller than that line moves the text down. The `item` theme target reflects the value as `align`.",
      default: "'center'",
    },
    {
      name: "density",
      type: "'compact' | 'balanced' | 'spacious' | 'table'",
      description: "Spacing density. \"compact\" uses 4 dp block padding, \"balanced\" uses 8 dp, and \"spacious\" uses 12 dp block and inline padding.",
      default: "'balanced'",
    },
    {
      name: "labelLines",
      type: "number",
      description: "Max lines before label truncates with ellipsis.",
    },
    {
      name: "descriptionLines",
      type: "number",
      description: "Max lines before description truncates with ellipsis.",
    },
    {
      name: "layout",
      type: "'stacked' | 'inline'",
      description: "How the label and description sit together. stacked puts the description on its own line below the label; inline keeps both on one line, description ellipsizing first, so the row fits a fixed-height host.",
      default: "'stacked'",
    },
    {
      name: "onClick",
      type: "() => void",
      description: "Press handler. Makes the item pressable with button semantics.",
    },
    {
      name: "href",
      type: "string",
      description: "Link URL. Makes the item a link that opens the address through the app’s link opener.",
    },
    {
      name: "isHighlighted",
      type: "boolean",
      description: "Highlighted state (the focus appearance).",
      default: "false",
    },
    {
      name: "isSelected",
      type: "boolean",
      description: "Selected state.",
      default: "false",
    },
    {
      name: "isDisabled",
      type: "boolean",
      description: "Disabled state. Interactive rows stay keyboard-reachable but cannot activate.",
      default: "false",
    },
    {
      name: "onPress",
      type: "() => void",
      description: "Called on a press: React Native's name for `onClick`, which it equals (use either). When both are given, `onPress` runs and `onClick` does not.",
    },
    {
      name: "endValue",
      type: "string",
      description: "A trailing value (UIKit's value cell: About › 17.2, a count before a chevron): secondary words before endContent. At accessibility text sizes it moves under the label as a start-aligned line, so the label keeps the row's width and wraps between words, while endContent (a chevron) stays at the end. A pressable row reads it after the description.",
    },
    {
      name: "tone",
      type: "'default' | 'destructive'",
      description: "The row's tone: 'destructive' draws the label and the leading slot's ink (marker, start content) in the error colour, stepped to 4.5:1 on the surface, page and pressed fill where the token falls short, as iOS's destructive row in a list (Sign Out, Delete Account); trailing content (a value, a chevron) stays as drawn. Disabled still wins. Default 'default'.",
    },
    {
      name: "labelWeight",
      type: "'normal' | 'medium' | 'semibold' | 'bold'",
      description: "The label's weight (Text's weights): 'semibold' for an unread message. Default: the theme's body weight.",
    },
    {
      name: "isFullSwipeAllowed",
      type: "boolean",
      description: "Whether a long swipe (or a fling) fires the outermost entry. False: the row only uncovers its entries and rests open, and an entry fires on a tap (SwiftUI isFullSwipeAllowed: false). Default true.",
    },
    {
      name: "onLongPress",
      type: "() => void",
      description: "Called when the row is held for the long-press duration (LONG_PRESS_MS, 500 ms). The hold consumes the touch: the release does not also run onClick, and a touch that moves past the slop first runs neither. Screen readers reach it as the standard long-press action. Offer the same action somewhere in the main UI too. A row with only onLongPress is one element too.",
    },
    {
      name: "stateLabel",
      type: "string",
      description: "Spoken-only state read after the row's name, never drawn (for example \"Now playing\" beside a playing-bars glyph): the element's accessibility value on a pressable row, otherwise hidden words after the text.",
    },
    {
      name: "backGesture",
      type: "'always' | 'atLeadingEdge' | 'never'",
      description: "When the back gesture may begin on a drag that starts on a row with swipe actions. Unset: the row keeps the drag toward a side with entries (the content-wide back swipe yields, as in Mail). 'always' or 'atLeadingEdge' give a drag toward the back direction to the back gesture (the other side still swipes open); 'never' keeps the back direction even without entries on that side. An open row closes first under every value: a drag toward the back direction closes it, and only a closed row gives that direction away. The leading entries stay reachable through the row's accessibility actions. The native swipe row honours it from its revision 2; on an older binary a row that sets it is drawn. Under every value the leading screen-edge strip still goes back on iOS.",
    },
    {
      name: "labelEndContent",
      type: "React.ReactNode",
      description: "Content drawn right after the label, before the description (an inline Beta badge after a feature's name, as an iOS sheet row's title accessory). It follows the label on its line and moves to the next line when the label fills it, at every text size, so the label is never cut for it; the slot gap separates them. A pressable row reads its words right after the label.",
    },
  ],
  examples: [
    {
      label: "Start and end content",
      code: `
import {Badge, Icon, Item, Text, VStack} from '@astryxdesign/react-native';

<VStack
  gap={1}
>
  <Item
    label="Release checklist"
    description="Updated by the release owners"
    startContent={<Icon icon="info" size="sm" color="secondary" />}
    endContent={<Badge label="3" variant="info" />}
  />
  <Item
    label="Build finished"
    description="All checks passed"
    startContent={<Icon icon="success" size="sm" color="success" />}
    endContent={<Text type="supporting" color="secondary">2h ago</Text>}
  />
</VStack>
`,
    },
    {
      label: "Pressable rows",
      code: `
import {Icon, Item, VStack} from '@astryxdesign/react-native';

<VStack
  gap={1}
>
  <Item
    label="Notifications"
    description="Mentions and replies"
    isSelected={false}
    onClick={handleClick}
  />
  <Item
    label="Privacy policy"
    description="Opens the policy page"
    href="https://example.com/privacy"
    endContent={<Icon icon="chevronRight" size="sm" color="secondary" />}
  />
</VStack>
`,
    },
    {
      label: "Leading glyph",
      code: `
import {Icon, Item, ItemGlyph, VStack} from '@astryxdesign/react-native';

<VStack
  gap={0}
>
  <Item
    density="table"
    label="Button"
    description="Triggers an action"
    startContent={<ItemGlyph monogram="B" />}
    endContent={<Icon icon="chevronRight" size="sm" color="tertiary" />}
  />
  <Item
    density="table"
    label="TopNav"
    description="App-level navigation bar"
    startContent={<ItemGlyph monogram="TN" />}
    endContent={<Icon icon="chevronRight" size="sm" color="tertiary" />}
  />
  <Item
    density="table"
    label="About"
    startContent={<ItemGlyph icon="info" />}
    endContent={<Icon icon="chevronRight" size="sm" color="tertiary" />}
  />
</VStack>
`,
    },
    {
      label: "Swipe actions",
      code: `
import {Item, VStack} from '@astryxdesign/react-native';

<VStack
  gap={0}
>
  <Item
    label="Quarterly report"
    description="Ada Park"
    onClick={handleClick}
    swipeBehavior="reveal"
    swipeActions={{
      leading: [
        {
          label: "Unread",
          variant: "accent",
          onActivate: handleActivate,
        },
      ],
      trailing: [
        {
          label: "Flag",
          variant: "neutral",
          onActivate: handleActivate,
        },
        {
          label: "Archive",
          variant: "destructive",
          hasRemoval: true,
          onActivate: handleActivate,
        },
      ],
    }}
  />
  <Item
    label="Design review notes"
    description="Sam Li"
    onClick={handleClick}
    swipeBehavior="reveal"
    swipeActions={{
      leading: [
        {
          label: "Unread",
          variant: "accent",
          onActivate: handleActivate,
        },
      ],
      trailing: [
        {
          label: "Flag",
          variant: "neutral",
          onActivate: handleActivate,
        },
        {
          label: "Archive",
          variant: "destructive",
          hasRemoval: true,
          onActivate: handleActivate,
        },
      ],
    }}
  />
  <Item
    label="Team offsite plan"
    description="Lee Chen"
    onClick={handleClick}
    swipeBehavior="reveal"
    swipeActions={{
      leading: [
        {
          label: "Unread",
          variant: "accent",
          onActivate: handleActivate,
        },
      ],
      trailing: [
        {
          label: "Flag",
          variant: "neutral",
          onActivate: handleActivate,
        },
        {
          label: "Archive",
          variant: "destructive",
          hasRemoval: true,
          onActivate: handleActivate,
        },
      ],
    }}
  />
</VStack>
`,
    },
    {
      label: "Badge after the label",
      code: `
import {Badge, Icon, Item, VStack} from '@astryxdesign/react-native';

<VStack
  gap={1}
>
  <Item
    label="Record audio"
    description="Speak, and it becomes a note"
    startContent={<Icon icon="microphone" size="sm" color="secondary" />}
    labelEndContent={<Badge label="Beta" appearance="outline" />}
    onClick={handleClick}
  />
  <Item
    label="Ask by voice for a summary of everything shared with you this week"
    startContent={<Icon icon="audioLines" size="sm" color="secondary" />}
    labelEndContent={<Badge label="Beta" appearance="outline" />}
    onClick={handleClick}
  />
</VStack>
`,
    },
    {
      label: "Truncation and inline layout",
      code: `
import {Item, VStack} from '@astryxdesign/react-native';

<VStack
  gap={1}
>
  <Item
    labelLines={1}
    descriptionLines={1}
    label="A label long enough to be cut to a single line with an ellipsis"
    description="And a description that is also cut to one line in this row"
  />
  <Item
    labelLines={1}
    descriptionLines={1}
    label="Inline"
    description="the description gives way first"
    layout="inline"
  />
</VStack>
`,
    },
  ],
};
