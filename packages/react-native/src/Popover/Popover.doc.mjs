// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "Popover",
  displayName: "Popover",
  import: "@astryxdesign/react-native",
  group: "Popover",
  category: "Overlay",
  keywords: [
    "popover",
    "popup",
    "dropdown",
    "tooltip",
    "overlay",
    "flyout",
    "callout",
    "popper",
    "anchor",
    "floating",
    "bubble",
  ],
  usage: {
    description: "A press-triggered overlay anchored to a button or trigger element. Use it for secondary actions, inline confirmations, or supplementary information that does not warrant a full dialog. For previews use HoverCard, for brief helper text use Tooltip. It is presented like a native popover: it grows out of its trigger and shrinks back into it on the theme’s motion tokens; with reduced motion it cross-fades, opacity only, in 200 ms or less.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- The trigger is read from raw touches on its wrapper; a screen reader’s activation sends none, so while a screen reader runs the trigger box replaces the child as the element (a button named by the child’s label prop, else Popover’s label). A child whose words are not a label prop is then named only by Popover’s label. Without a screen reader the child control does not expose the expanded state (Popover does not clone it).\n- With hasAutoFocus, focus moves to the surface’s name (else its close button) once the surface is drawn, and returns to the trigger on close: the trigger box while assistive technology runs, else the child’s press control when it reports its view (Button, IconButton; another child gets no focus return). Without a label the surface has no name element. On Android the focus event is sent once the placed surface has laid out (its onLayout at its position, else the next frame) and once more on the following frame (JavaScript cannot see where TalkBack’s focus went, so the retry is unconditional); under assistive technology a modal popover moves focus in even with hasAutoFocus={false}, standing in for the modal flag Android lacks. Whether VoiceOver/TalkBack land there is not measured.\n- Assistive technology on Android means a screen reader or any enabled accessibility service (React Native’s Android screen-reader flag is touch exploration only, so TalkBack without explore-by-touch or Switch Access would otherwise read as none); an unrelated service such as autofill also draws the close button and moves focus.\n- The close button is always an element of the open surface but is drawn only while assistive technology runs; otherwise it is a 1 × 1 clipped element (core shows it on keyboard focus; React Native reports no assistive-technology focus on a view to show it then). On Android it is then a button element at least 48 dp square in the surface’s flow.\n- isModal sets accessibilityViewIsModal on the surface (iOS: the page behind is hidden while it is open; the close button, the escape gesture and Android back dismiss it). Android has no modal flag for a view, so TalkBack can still reach the page behind the surface after focus moves in.\n- Light dismiss needs a LayerProvider (it listens for touches under it); without one the in-place surface closes only through its trigger, Android back or the escape gesture.\n- In a sheet, the sheet is named by label only (core falls back to the trigger’s text), and hasEscapeDismiss={false} does not stop Android back from closing it.\n\nNative additions: sheet presentation.",
    bestPractices: [
      {
        guidance: true,
        description: "Keep popover content focused on a single task or piece of information.",
      },
      {
        guidance: true,
        description: "Provide a clear way to close: either by pressing outside or with an explicit close button.",
      },
      {
        guidance: true,
        description: "Theme the painted surface through the canonical popover target.",
      },
      {
        guidance: false,
        description: "Nest popovers inside other popovers; it creates confusing focus and navigation.",
      },
      {
        guidance: false,
        description: "Assume input complexity alone determines the presentation; evaluate the task's focus, space, and interaction requirements.",
      },
      {
        guidance: false,
        description: "Assume scrolling alone means Popover is the wrong component; a bounded Popover may scroll while a focused anchored interaction remains appropriate.",
      },
    ],
  },
  props: [
    {
      name: "children",
      type: "React.ReactNode",
      description: "Trigger element: a control such as a Button.",
    },
    {
      name: "content",
      type: "React.ReactNode",
      description: "Content to display inside the popover.",
      required: true,
    },
    {
      name: "placement",
      type: "'above' | 'below' | 'start' | 'end'",
      description: "Position placement relative to the trigger. Logical: start/end resolve against the popover's own inherited direction, so RTL contexts mirror automatically.",
      default: "'below'",
    },
    {
      name: "alignment",
      type: "'start' | 'center' | 'end'",
      description: "Alignment along the placement axis. Logical: start/end follow the popover's own inherited direction (RTL mirrors).",
      default: "'start'",
    },
    {
      name: "isOpen",
      type: "boolean",
      description: "Whether the popover is shown in controlled mode.",
    },
    {
      name: "onOpenChange",
      type: "(isOpen: boolean) => void",
      description: "Callback fired when the popover visibility changes.",
    },
    {
      name: "isEnabled",
      type: "boolean",
      description: "When false, trigger interactions are ignored.",
      default: "true",
    },
    {
      name: "padding",
      type: "0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10",
      description: "Inner padding of the popover surface on the spacing scale (0, 0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10), matching the padding prop on Card and Stack. Pass 0 for a flush surface when the content owns its own edges, such as a list of rows or a header with a rule, and pad the content itself. The padding sits on the painted popover target, so a theme padding on that target replaces it.",
      default: "3",
    },
    {
      name: "label",
      type: "string",
      description: "Accessible label for the popover dialog. A sheet without one is named by the trigger’s text.",
    },
    {
      name: "isModal",
      type: "boolean",
      description: "Whether the popover surface is marked modal for screen readers (see the gaps).",
      default: "true",
    },
    {
      name: "hasCloseButton",
      type: "boolean",
      description: "Whether to include a hidden close button for accessibility.",
      default: "true",
    },
    {
      name: "closeButtonLabel",
      type: "string",
      description: "Label for the hidden close button.",
      default: "'Close popover'",
    },
    {
      name: "hasAutoFocus",
      type: "boolean",
      description: "Whether to move focus into the popover when it opens. Focus enters the first genuine content control; dialogs with none fall back to the labeled surface. The generated fallback close control shows only while a screen reader runs. Set to false for input-owned focus, inline showcases, or documentation previews.",
      default: "true",
    },
    {
      name: "hasLightDismiss",
      type: "boolean",
      description: "Whether pressing outside dismisses the popover. Set to false for surfaces that stay open until explicitly dismissed, like onboarding coachmarks.",
      default: "true",
    },
    {
      name: "hasEscapeDismiss",
      type: "boolean",
      description: "Whether Android back and the VoiceOver escape gesture dismiss the popover.",
      default: "true",
    },
    {
      name: "presentation",
      type: "'popover' | 'bottom-sheet' | 'adaptive'",
      description: "The surface that holds the content. 'popover' anchors it to the trigger, 'bottom-sheet' presents it in a modal BottomSheet labeled by label, and 'adaptive' uses the BottomSheet on a compact screen (one the theme counts as compact: narrower than its md width point or shorter than 500 dp, so a phone in either orientation) and the anchored popover elsewhere. In a sheet, placement, alignment, width, role, isModal and hasAutoFocus do not apply; the sheet always light-dismisses (a tap outside it or a swipe down closes it, whatever hasLightDismiss says), Android back and the VoiceOver escape gesture follow hasEscapeDismiss, and the fallback close stays hidden. The surface is chosen as it opens and kept until it closes.",
      default: "'popover'",
    },
    {
      name: "triggerWidth",
      type: "'hug' | 'fill'",
      description: "The trigger's width: 'hug' (default) keeps its own width, as a button; 'fill' stretches it across its parent, as the web's block anchor (a row or card that opens a popover).",
    },
    {
      name: "sheetTitle",
      type: "string",
      description: "With presentation 'bottom-sheet' or 'adaptive' on a compact screen: a header row above the content with this title and a Done button that closes the sheet (the visible title; `label` stays the spoken name when given).",
    },
  ],
  examples: [
    {
      label: "Trigger and open surface",
      code: `
import {Button, Popover, Text} from '@astryxdesign/react-native';

// PopoverPreview is the doc site’s static drawing of the open surface; in an app it floats under the trigger while open.
<>
  <Popover
    content={<Text type="body">Popover content goes here.</Text>}
  >
    <Button label="Open popover" variant="secondary" />
  </Popover>
  <PopoverPreview>
    <Text type="body">Popover content goes here.</Text>
  </PopoverPreview>
</>
`,
    },
    {
      label: "Flush surface for a list of rows",
      code: `
import {Button, List, ListItem, Popover} from '@astryxdesign/react-native';

// PopoverPreview is the doc site’s static drawing of the open surface; in an app it floats under the trigger while open.
<>
  <Popover
    label="Recent files"
    padding={0}
    content={
      <List>
        <ListItem
          label="Quarterly report.pdf"
          onClick={handleClick}
        />
        <ListItem label="Roadmap.key" onClick={handleClick} />
      </List>
    }
    isOpen={false}
    onOpenChange={setIsOpen}
  >
    <Button label="Recent" variant="secondary" />
  </Popover>
  <PopoverPreview
    label="Recent files"
    padding={0}
  >
    <List>
      <ListItem label="Quarterly report.pdf" onClick={handleClick} />
      <ListItem label="Roadmap.key" onClick={handleClick} />
    </List>
  </PopoverPreview>
</>
`,
    },
    {
      label: "Roomier surface for a form",
      code: `
import {Button, Popover, Text} from '@astryxdesign/react-native';

// PopoverPreview is the doc site’s static drawing of the open surface; in an app it floats under the trigger while open.
<>
  <Popover
    label="Save search"
    padding={4}
    content={
      <>
        <Text>Name this search to find it again later.</Text>
        <Button label="Save" variant="primary" />
      </>
    }
    isOpen={false}
    onOpenChange={setIsOpen}
  >
    <Button label="Save search" variant="secondary" />
  </Popover>
  <PopoverPreview
    label="Save search"
    padding={4}
  >
    <Text>Name this search to find it again later.</Text>
    <Button label="Save" variant="primary" />
  </PopoverPreview>
</>
`,
    },
    {
      label: "Presented as a bottom sheet",
      code: `
import {Button, Popover} from '@astryxdesign/react-native';

<Popover
  label="Sort by"
  presentation="bottom-sheet"
  content={
    <>
      <Button label="Newest" variant="ghost" width="fill" />
      <Button label="Oldest" variant="ghost" width="fill" />
      <Button label="Name" variant="ghost" width="fill" />
    </>
  }
  isOpen={false}
  onOpenChange={setIsOpen}
>
  <Button
    label="Sort"
    icon="arrowsUpDown"
    variant="secondary"
  />
</Popover>
`,
    },
  ],
};
