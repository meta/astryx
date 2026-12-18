// Copyright (c) Meta Platforms, Inc. and affiliates.
// The component's doc for `astryx component`. scripts/component-docs.test.mjs checks its props against the component's
// contract and compiles its examples for iOS and Android.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export default {
  type: "component",
  name: "BottomSheet",
  displayName: "Bottom Sheet",
  import: "@astryxdesign/react-native",
  group: "BottomSheet",
  category: "Overlay",
  keywords: [
    "bottom sheet",
    "sheet",
    "mobile",
    "touch",
    "drag",
    "swipe",
    "snap point",
    "detent",
    "resize",
    "dismiss",
    "grab handle",
    "dialog",
    "overlay",
    "modal",
    "form",
    "mobile keyboard",
    "visual viewport",
  ],
  usage: {
    description: "A mobile touch surface for filters, actions, forms, and detail views that should rise from the bottom of the viewport. For a multi-step flow, give each step its own sheet and one state value that names the open step (see Replacing a sheet); open a second sheet over the first when a step should stay visible beneath it.\n\nStacking. Every sheet keeps its own isOpen. Open a sheet while another scrim sheet is open and it stacks on top: the sheet beneath stays mounted with its scroll position and inputs, recedes behind the new one (the nearest covered sheet shrinks to 0.96 and lifts 8 dp, deeper ones to 0.92 and 16 dp). The sheets can be siblings, live in separate components, or sit inside another sheet's content. No wrapper component is needed.\n\nOrder is open order. The top sheet is the one presented most recently that is still open; a sheet that closes and reopens comes back on top. When several sheets open in one update (a deep link into a flow), there is no open order between them, so tree order decides: a sheet below the sheets rendered in its content, siblings in the order they are written. That order is right in the first painted frame.\n\nOne scrim. Only the bottom sheet's backdrop dims the page; the backdrops of the sheets above it are transparent, so a stack never darkens per level. The dim holds steady while sheets push and pop, and if the bottom sheet closes while sheets remain above it, the next sheet's backdrop takes over in the same frame.\n\nDismissal. A tap on the scrim, a downward swipe, Android back and the VoiceOver escape gesture reach only the top sheet, through that sheet's own onOpenChange, and that sheet's purpose applies: required blocks all of them, form blocks the scrim and the swipe. Nothing closes a whole stack at once; set every sheet closed in one update when a flow is done and they leave together.\n\nClosing a covered sheet from code. Sheets rendered inside the closing sheet's content are part of it: they are presented only while it is open and leave with it. Their isOpen stays yours, as with a Dialog rendered in a closed Dialog: nothing is written to it, and a nested sheet that is still open when its host reopens is presented again, on top. Set it closed yourself when the flow is done. Sheets above the closing sheet that are not in its content stay open and keep their order; the closing sheet slides out from beneath them, and if it owned the scrim, the sheet above takes it over.\n\nReplacing a sheet. Close the top sheet and open another in the same update (one state value that names the open step does this) and the new sheet replaces it instead of stacking on it: the new sheet rises above the one it replaces; if the replaced sheet is taller it moves down to meet the new sheet's top edge at the same time; the replaced sheet fades only after both motions finish, and is inert and hidden from assistive technology from the start. The scrim holds steady throughout, with no dip; focus moves into the new sheet; and when the flow closes, focus returns to the element that opened its first sheet, whichever sheet closed last. A multi-step flow needs no wrapper: give each step its own BottomSheet. A replace happens only when exactly one sheet closes and one opens in the update, the closing sheet was the top sheet of its stack, and the move was made from inside it (the control last pressed, or with no recent press the focused element, was in the closing sheet, as a step's own Continue or Back button is); a covered sheet closing while a sheet opens, a close and an open in different updates, or a close and an open driven from a control outside the closing sheet (two unrelated owners acting at once) keep the ordinary push and pop motion and their own focus return. A replace over an open stack runs one level up and leaves the sheets beneath covered. Non-modal sheets (hasScrim={false}) replace each other the same way, with no scrim. A non-modal sheet returns focus to its opener on close only while focus is still inside it; focus taken elsewhere on the live page stays there.\n\nFocus. Opening a sheet moves focus into it. Closing the top sheet returns focus into the sheet it reveals: to the control that opened it when that control is still there, otherwise to the revealed sheet's panel. When the last sheet closes, the standalone rules apply: focus returns to the element that opened the sheet (core’s finalFocusRef, which names another target, is not offered here), with a focus ring only after keyboard input. When every sheet of a stack closes in one update, focus returns once, to the bottom sheet's opener, after the last dialog has closed.\n\nCaveats. A Dialog, AlertDialog, or Popover opened from a sheet paints above the sheet and does not make it recede; a sheet opened from inside that Dialog paints above the Dialog and stacks over the sheet beneath. Sheets with hasScrim={false} stay out of the stack entirely (they replace each other, but never stack, recede, or take the scrim). A sheet React hides (a suspended Suspense boundary, Activity mode=\"hidden\") leaves the stack and closes its dialog; when it is shown again it is presented again, on top.\n\nOn React Native (iOS and Android): partial: the differences from the web component are below.\n\nDifferences from the web component:\n- Native sheet (iOS, only with the platform package’s presentation host, e.g. NativePresentationProvider; otherwise the drawn sheet below): UIKit draws the container, so the theme’s surface, radius and shadow do not apply there. Presentations are queued one at a time (UIKit refuses a presentation during another transition): sheets opened in one update rise one after another, a replaced sheet closes before the next rises, and closing a covered sheet takes the sheets above it with it (they rise again while still open). A covered sheet keeps its own detent: UIKit dims it and steps it back behind the new sheet from the large detent; a covered partial-height sheet is tucked out of view, even under a shorter sheet (iOS 27 simulator: the nested menu’s Share sheet under Add to collection). So on iOS a covered partial-height sheet is not seen at all, where core’s (and the drawn sheet) recedes in place, dimmed. The card effect behind a full-height sheet over the page was not observed. A hug sheet waits one layout pass for its measurement before it rises. The heights crossing to UIKit leave out the bottom safe area; that reading, iOS 26 glass and keyboard avoidance are simulator observations at most. Stop changes reach onDetentChange and a blocked swipe or tap outside a form sheet reaches onDismissAttempt; the confirm-discard prompt itself is the app’s (no action-sheet preset). Android has no native sheet (Material’s BottomSheetDialog is not bridged).\n- Drawn sheet: it imitates the iOS sheet — springs in UIKit’s response/damping form (critically damped, 0.5 s: the system’s smooth spring, not measured from UISheetPresentationController), rubber band, scrim tied to position — but cannot scale the page behind it (no card effect: it lives in its own window) and draws no glass.\n- Snap points are viewport fractions only: core’s '<n>%' and '<n>px' strings have no portable form in the contract (a number array), so a fixed-height peek is approximated by a fraction of the window.\n- The drag between stops, the fling (one stop per fling, iOS-style; core projects the throw and may skip a stop), the body-to-sheet hand-off at the content’s top and the native-driver motion are unverified on a device; the sheet translates to a lower stop instead of resizing its scroll area (core resizes it), so content below the visible part is not scrollable until the sheet is back at its top stop, as on iOS.\n- Body drags: the content’s native scroll view is off whenever the sheet owns body drags (below the top stop, and at the top stop while the content is at its top), because a JavaScript claim cannot take a touch back from a native scroll view. In those states an upward drag past full height scrolls the content from JavaScript, and the coast after a release is a timed scroll to UIKit’s projected stop, not the platform’s own deceleration. Once the content has scrolled away from its top it scrolls natively, and a drag that scrolls it back to its top does not continue into the sheet in the same touch (lift and pull again); a native sheet hands over mid-drag. In a modal sheet whose drag runs in JavaScript the panel holds a body touch no control claimed on start (React Native’s Modal host claims every such touch otherwise, and then nothing inside is asked about the moves); so inside a modal sheet a view that claims a touch only on its first moves (a JavaScript swipe row) does not get it, as in any React Native Modal.\n- Keyboard (drawn sheet): a tall sheet with a footer keeps its place (at a lower stop it goes to its top stop while the keyboard shows, as UIKit’s sheet does, and returns on hide) and its footer rides the keyboard (a KeyboardAccessoryView: the body shrinks above it; with the platform’s keyboard dock the footer follows an interactive dismissal); any other sheet rises as a whole by the part of the window the keyboard covers (none when the window itself shrank). On iOS both move on the keyboard’s own duration and curve; Android moves at the end of the keyboard’s change (it sends no curve), and there too a tall sheet with a footer does not lift: its footer pads by the overlap the sheet computes from its settled stop (not a window measurement, which a moving panel would make stale). It does not scroll a focused field into view; core does that only for a fully expanded tall sheet. Unverified on a device, Android’s window resizing included.\n- Ahead of core: hasCloseButton (an info sheet without a header draws Close beside the grabber; false when the content ends in its own Cancel), header (pinned above the scrolling body; a sheet with one draws no Close), footer (pinned below it: core’s Tokenizer and PowerSearch sheets pin their actions there in their own markup), detentIndex/onDetentChange (the stop as an index, tallest first; stops closer than the merge distance count as one, so an index can name fewer stops than snapPoints lists) and onDismissAttempt. A no-scrim sheet still presents in the route-level layer, above screens the app pushes (no in-screen presentation), and a non-dismissible sheet that is not a form or an alert dialog does not exist (the Maps ledger).\n- Stacking: a covered drawn sheet recedes (core’s 0.96 / 0.92 scale and lift) on the settle spring and also dims, as UIKit dims a covered page sheet (core dims the page once and leaves covered sheets undimmed). Under Reduce Motion it only dims. A covered native sheet is the system’s: see the native sheet gap.\n- Replacing (core’s replace handoff): when exactly one sheet closes and one opens in the same update and the closing sheet was on top, the new sheet replaces it: it rises above the retained sheet, which moves down to its top edge if taller and then fades; the scrim holds and focus moves in, and closing the flow returns focus to its opener. Core also requires the move to come from a control inside the closing sheet; here any such update pairs (no DOM containment to test). Native: UIKit presents the new sheet over the retained one (which fades out beneath it) and Back dismisses it; the drawn sheet runs core’s motion on the present spring and the theme’s medium fade.\n- BottomSheetSwitcher and sheetId are not offered (core deprecates both): give each step its own BottomSheet.\n- Focus into a scrim sheet is left to the system Modal (TalkBack moved it in the emulator inspection; VoiceOver not measured); a no-scrim sheet moves it to its name (iOS) or Close. On iOS the name is a heading element laid over the handle strip (a frame the panel’s width; the handle is not otherwise an element), so VoiceOver’s cursor sits on the grab bar when it reads the title. Focus returns to the library press control (Button, IconButton, ToggleButton, Item) activated last before the sheet opened, after the exit motion: the sheet holds no ref to its opener, so an opener that is not a library press control gets no focus return. Whether VoiceOver/TalkBack land there is not measured.\n\nNative additions: native iOS sheet, detents.",
    bestPractices: [
      {
        guidance: true,
        description: "Use for mobile-first surfaces (filters, share sheets, quick actions) where the content should rise from the bottom edge.",
      },
      {
        guidance: true,
        description: "For a drill-in, open the next sheet over the current one and keep each sheet's isOpen where its data lives; a detail sheet can sit inside the list sheet that opens it, right next to the row. Close every sheet in one update to close the whole flow.",
      },
      {
        guidance: true,
        description: "Pick the starting height that fits the content: 'hug' for short bounded content, 'capped' for lists, and 'tall' for forms or streaming/resizing content.",
      },
      {
        guidance: true,
        description: "Use purpose='form' to protect entered data from scrim presses and swipes while keeping Android back and the VoiceOver escape gesture available; reserve purpose='required' for flows that must end through an explicit action.",
      },
      {
        guidance: false,
        description: "Don't make the sheet content overly long. Break it into steps, each its own sheet, with one state value naming the open step; moving on replaces one with the next.",
      },
      {
        guidance: false,
        description: "Don't stack more than two or three sheets: deeper sheets share the second recede step and the user has to pop them one at a time. Replace steps instead (close one, open the next in one update) when they do not need to stay visible.",
      },
    ],
  },
  props: [
    {
      name: "isOpen",
      type: "boolean",
      description: "Whether a standalone sheet is open. Fully controlled; pair with onOpenChange.",
    },
    {
      name: "onOpenChange",
      type: "(isOpen: boolean) => void",
      description: "For a standalone sheet, called when it requests an open-state change. Automatic calls follow purpose: info dismisses on Android back, the VoiceOver escape gesture, scrim press, or swipe; form dismisses on Android back or the VoiceOver escape gesture only; required never dismisses implicitly.",
    },
    {
      name: "purpose",
      type: "'required' | 'form' | 'info'",
      description: "Controls implicit dismissal behavior, matching Dialog. info allows Android back, the VoiceOver escape gesture, scrim press, and swipe-to-dismiss. form protects entered data by blocking scrim press and swipe while allowing Android back and the VoiceOver escape gesture. required blocks every implicit dismissal path and is announced as an alert dialog. Explicit controls may still update the controlled state.",
      default: "'info'",
    },
    {
      name: "label",
      type: "string",
      description: "Accessible label for the sheet. Required; the sheet has no built-in heading to derive a name from.",
      required: true,
    },
    {
      name: "children",
      type: "React.ReactNode",
      description: "Sheet content in a scrollable area. If it includes a text-entry control that can bring up the mobile keyboard, use height='tall' and keep the sheet fully expanded while editing.",
      required: true,
    },
    {
      name: "padding",
      type: "0 | 0.5 | 1 | 1.5 | 2 | 3 | 4 | 5 | 6 | 8 | 10",
      description: "Internal padding of the sheet content using the spacing scale, matching Dialog. When omitted, uses the theme default for bottom sheets (--spacing-4 unless the theme sets padding on bottom-sheet). A lone Section child escapes the padding, and bleed children such as Table and Divider compensate against it. Use 0 for edge-to-edge content that supplies its own inset. Whatever the padding, the block-start inset is never less than the grab bar's height (--spacing-6), so resting content starts below the bar.",
    },
    {
      name: "height",
      type: "'hug' | 'capped' | 'tall'",
      description: "How tall the sheet is. Named budgets: 'hug' fits its content up to 92% of the viewport, 'capped' is a scrolling mid-height panel (~62%), and 'tall' is a pinned near-full panel (~92%) for content that streams in. On shorter screens the sheet fills the available height. Core’s numeric and CSS-length heights are not offered here. Give snapPoints (fractions of the window) to let the user drag between heights. With the keyboard up the sheet rises above it and shrinks to fit. Native values: `hug` is the web's `\"hug\"`, `capped` is the web's `\"capped\"`, `tall` is the web's `\"tall\"`.",
      default: "'capped'",
    },
    {
      name: "snapPoints",
      type: "ReadonlyArray<number>",
      description: "Extra heights the sheet can rest at when dragged; its own height is always the tallest stop, and omitting this gives a sheet that only opens and closes. Each stop is the sheet's visible height: a number is a fraction of the window height (0.5 is half the screen); core's percent and pixel strings are not offered here. A stop of a quarter of the sheet or less is a peek: it slides away instead of reflowing, and thins the scrim.",
    },
    {
      name: "hasScrim",
      type: "boolean",
      description: "For a standalone BottomSheet, whether to render a scrim, the semi-transparent overlay that covers and blocks the background. true (default) presents the sheet modally with a scrim: the screen behind is blocked, and a tap on the scrim dismisses when purpose='info'. A scrim sheet also takes part in stacking (see Stacking). false shows no scrim, no focus containment and no scroll lock, and leaves the screen behind interactive; a no-scrim sheet neither stacks nor is stacked on, but no-scrim steps replace each other with the same handoff. In a multi-step flow, set hasScrim the same on every step.",
      default: "true",
    },
    {
      name: "closeButton",
      type: "'auto' | 'hidden' | 'own'",
      description: "The sheet's Close button: `auto` (default; the library's, drawn beside the grabber on a header-less `info` sheet, otherwise only for screen readers, per `purpose`), `hidden` (the content ends in its own dismiss such as a Cancel row: no drawn Close, the screen-reader one stays; was `hasCloseButton={false}`) or `own` (the sheet's header or content has its own Close: the library adds none, not even for screen readers, so a screen reader hears one Close). The escape gesture and Android back still dismiss as `purpose` allows. Replaces `hasCloseButton`.",
    },
    {
      name: "header",
      type: "React.ReactNode",
      description: "Pinned content above the scrolling body (a search field, a title row): it stays in place while the body scrolls, and a vertical drag on it moves the sheet like a drag on the grabber.",
    },
    {
      name: "footer",
      type: "React.ReactNode",
      description: "Pinned content below the scrolling body (a sheet's actions, as core's Tokenizer and PowerSearch sheets pin Clear all and Save): it stays in place while the body scrolls and takes the bottom safe-area inset.",
    },
    {
      name: "detentIndex",
      type: "number",
      description: "The stop the sheet rests at, as an index into its stops tallest first: 0 is the full `height`, then each snap point below it, taller first (stops closer than a few points merge). The sheet opens there and moves when it changes; a drag or a screen reader's adjust settles where the person chose and reports it through onDetentChange (as UIKit's selectedDetentIdentifier). Omitted: the sheet opens at its first snap point (the stop nearest snapPoints[0], as UIKit opens at the first detent listed), or at its full height without snap points.",
    },
    {
      name: "onDetentChange",
      type: "(index: number) => void",
      description: "Called with the stop index (tallest first) when the person moves the sheet to another stop: a drag, a fling or a screen reader's adjust; not when detentIndex moves it.",
    },
    {
      name: "onDismissAttempt",
      type: "(event: BottomSheetDismissAttemptEvent) => void",
      description: "Called when the person tries to dismiss a sheet its purpose keeps open (a `form` or `required` sheet), with how (`event.reason`): `swipe` (a swipe down past the dismiss line, which rubber-bands back), `scrim` (a tap outside), `escape` (VoiceOver's two-finger scrub) or `back` (Android or system back). Use it to ask whether to discard a draft (an action sheet: Discard / Keep editing). With it, a body drag can make that attempt even on a sheet without snap points. The native sheet forwards the presentation host's attempt reason (today `swipe` or `escape`; never `scrim` or `back`), the drawn sheet reports all four.",
    },
    {
      name: "onDismissed",
      type: "() => void",
      description: "Called once the sheet has fully left the screen (its window is gone), whatever closed it: a swipe, Close, the scrim, back or escape, or `isOpen` set to false. Not called when the sheet unmounts, while it is hidden (`isHidden`), or while a replacing sheet keeps it beneath. Use `onDismissed` (not `onOpenChange(false)`) to present the next surface.",
    },
    {
      name: "presentation",
      type: "'auto' | 'native' | 'drawn'",
      description: "Which sheet presents the content. 'auto' (default): the system sheet (UIKit's sheet presentation) when the app provides a native sheet host, else the drawn sheet. 'native': the same, warning in development when no host is available. 'drawn': always this library's own sheet. iOS only.",
    },
  ],
  examples: [
    {
      label: "Basic",
      code: `
import {BottomSheet, Button, Heading, Text} from '@astryxdesign/react-native';

<>
  <Button
    label="Open filters"
    variant="secondary"
    onClick={handleClick}
  />
  <BottomSheet
    isOpen={false}
    label="Filters"
    height="hug"
    onOpenChange={setIsOpen}
  >
    <Heading level={3}>Filters</Heading>
    <Text>
      Adjust the properties below, then open the preview.
    </Text>
  </BottomSheet>
</>
`,
    },
    {
      label: "Tall sheet (a list)",
      code: `
import {BottomSheet, Button, Heading, Text} from '@astryxdesign/react-native';

<>
  <Button
    label="Open nearby places"
    variant="secondary"
    onClick={handleClick}
  />
  <BottomSheet
    height="tall"
    label="Nearby places"
    isOpen={false}
    onOpenChange={setIsOpen}
  >
    <Heading level={3}>Nearby places</Heading>
    <Text>Place 1</Text>
    <Text>Place 2</Text>
    <Text>Place 3</Text>
    {/* …and 9 more Text like these */}
  </BottomSheet>
</>
`,
    },
    {
      label: "A peek, a working height, and full",
      code: `
import {BottomSheet, Button, Heading, Text} from '@astryxdesign/react-native';

<>
  <Button
    label="Open route"
    variant="secondary"
    onClick={handleClick}
  />
  <BottomSheet
    height="tall"
    snapPoints={[0.12, 0.5]}
    label="Route"
    isOpen={false}
    onOpenChange={setIsOpen}
  >
    <Heading level={3}>Route</Heading>
    <Text>12 min · 3.4 km</Text>
  </BottomSheet>
</>
`,
    },
    {
      label: "Stacked: a nested menu opens over its parent",
      code: `
import {AlertDialog, BottomSheet, Button, HStack, Heading, Icon, List, ListItem, Text, TextInput, VStack} from '@astryxdesign/react-native';

<>
  <Button
    label="Share photo"
    icon="share"
    variant="secondary"
    onClick={handleClick}
  />
  <BottomSheet
    isOpen={false}
    onOpenChange={setIsOpen}
    label="Share"
    height="capped"
  >
    <Heading level={3}>Share</Heading>
    <HStack gap={3} vAlign="center">
      <Icon icon="photo" color="secondary" />
      <VStack gap={0.5}>
        <Text weight="semibold">Lake at dawn</Text>
        <Text type="supporting" color="secondary">
          Photo · 4.2 MB
        </Text>
      </VStack>
    </HStack>
    <List hasDividers edge="flush">
      <ListItem
        label="Copy link"
        startContent={<Icon icon="copy" color="secondary" />}
        onClick={handleClick}
      />
      <ListItem
        label="Send in a message"
        startContent={<Icon icon="send" color="secondary" />}
        onClick={handleClick}
      />
      <ListItem
        label="Add to collection"
        description="1 selected"
        startContent={<Icon icon="bookmark" color="secondary" />}
        endContent={<Icon icon="chevronRight" color="tertiary" size="sm" />}
        onClick={handleClick}
      />
    </List>
  </BottomSheet>
  <BottomSheet
    isOpen={false}
    onOpenChange={setIsOpen}
    label="Add to collection"
    height="hug"
  >
    <Button
      label="Share"
      icon="chevronLeft"
      variant="ghost"
      size="sm"
      onClick={onBack}
    />
    <Heading level={2}>Add to collection</Heading>
    <List hasDividers edge="flush">
      <ListItem
        label="Summer trips"
        description="24 items"
        startContent={<Icon icon="grid" color="secondary" />}
        endContent={<Icon icon="check" color="accent" />}
        isSelected
        onClick={handleClick}
      />
      <ListItem
        label="Recipes"
        description="12 items"
        startContent={<Icon icon="grid" color="secondary" />}
        isSelected={false}
        onClick={handleClick}
      />
      <ListItem
        label="Design ideas"
        description="38 items"
        startContent={<Icon icon="grid" color="secondary" />}
        isSelected={false}
        onClick={handleClick}
      />
      <ListItem
        label="New collection"
        startContent={<Icon icon="plus" color="accent" />}
        onClick={handleClick}
      />
    </List>
    <Button label="Done" width="fill" onClick={handleClick} />
  </BottomSheet>
  <BottomSheet
    isOpen={false}
    onOpenChange={handleOpenChange}
    label="New collection"
    height="hug"
    purpose="form"
    onDismissAttempt={handleDismissAttempt}
  >
    <Heading level={3}>New collection</Heading>
    <TextInput
      label="Name"
      placeholder="Weekend hikes"
      value=""
      onChange={setValue}
    />
    <HStack gap={2} hAlign="between">
      <Button
        label="Cancel"
        variant="secondary"
        onClick={handleClick}
      />
      <Button label="Create" onClick={create} />
    </HStack>
  </BottomSheet>
  <AlertDialog
    isOpen={false}
    onOpenChange={setIsOpen}
    title="Discard this collection?"
    actions={[
      {
        label: "Discard",
        variant: "destructive",
        onClick: discard,
      },
    ]}
    cancelLabel="Keep Editing"
  />
</>
`,
    },
    {
      label: "Multi-step flow: each step replaces the last",
      code: `
import {BottomSheet, Button, HStack, Heading, List, ListItem, RadioList, RadioListItem, SegmentedControl, SegmentedControlItem, Text, TextInput} from '@astryxdesign/react-native';

<>
  <Button
    label="Book a table"
    icon="calendar"
    variant="secondary"
    onClick={handleClick}
  />
  <BottomSheet
    isOpen={false}
    onOpenChange={handleOpenChange}
    label="Choose a time"
    height="tall"
  >
    <HStack gap={2} hAlign="between" vAlign="center">
      <Text type="supporting" color="secondary">1 of 3</Text>
    </HStack>
    <Heading level={2}>Choose a time</Heading>
    <SegmentedControl
      label="Guests"
      value="2"
      onChange={setValue}
    >
      <SegmentedControlItem label="1" value="1" />
      <SegmentedControlItem label="2" value="2" />
      <SegmentedControlItem label="3" value="3" />
      <SegmentedControlItem label="4" value="4" />
      <SegmentedControlItem label="5+" value="5+" />
    </SegmentedControl>
    <RadioList
      label="Tonight"
      value="7:00"
      onChange={setValue}
    >
      <RadioListItem label="6:00 PM" value="6:00" />
      <RadioListItem label="6:30 PM" value="6:30" />
      <RadioListItem label="7:00 PM" value="7:00" />
      <RadioListItem label="7:30 PM" value="7:30" />
      <RadioListItem label="8:00 PM" value="8:00" />
    </RadioList>
    <Button label="Continue" width="fill" onClick={handleClick} />
  </BottomSheet>
  <BottomSheet
    isOpen={false}
    onOpenChange={handleOpenChange}
    label="Your details"
    height="tall"
  >
    <HStack gap={2} hAlign="between" vAlign="center">
      <Button
        label="Back"
        icon="chevronLeft"
        variant="ghost"
        size="sm"
        onClick={onBack}
      />
      <Text type="supporting" color="secondary">2 of 3</Text>
    </HStack>
    <Heading level={2}>Your details</Heading>
    <TextInput
      label="Name"
      value="Robin"
      onChange={setValue}
    />
    <TextInput
      label="Note for the restaurant"
      placeholder="Window seat, high chair…"
      value=""
      onChange={setValue}
      isOptional
    />
    <Button label="Continue" width="fill" onClick={handleClick} />
  </BottomSheet>
  <BottomSheet
    isOpen={false}
    onOpenChange={handleOpenChange}
    label="Review"
    height="tall"
  >
    <HStack gap={2} hAlign="between" vAlign="center">
      <Button
        label="Back"
        icon="chevronLeft"
        variant="ghost"
        size="sm"
        onClick={onBack}
      />
      <Text type="supporting" color="secondary">3 of 3</Text>
    </HStack>
    <Heading level={2}>Review</Heading>
    <List hasDividers edge="flush">
      <ListItem
        label="Guests"
        endContent={<Text color="secondary">2</Text>}
      />
      <ListItem
        label="Time"
        endContent={<Text color="secondary">Tonight, 7:00 PM</Text>}
      />
      <ListItem
        label="Name"
        endContent={<Text color="secondary">Robin</Text>}
      />
    </List>
    <Button label="Done" width="fill" onClick={handleClick} />
  </BottomSheet>
</>
`,
    },
    {
      label: "Drawn sheet over native bars",
      code: `
// iOS only.
import {BottomSheet, Button, Heading, Text} from '@astryxdesign/react-native';

<>
  <Button
    label="Open sort options"
    variant="secondary"
    onClick={handleClick}
  />
  <BottomSheet
    presentation="drawn"
    height="capped"
    label="Sort options"
    isOpen={false}
    onOpenChange={setIsOpen}
  >
    <Heading level={3}>Sort options</Heading>
    <Text>Option 1</Text>
    <Text>Option 2</Text>
    <Text>Option 3</Text>
    {/* …and 6 more Text like these */}
  </BottomSheet>
</>
`,
    },
    {
      label: "Protect form input",
      code: `
import {BottomSheet, Button, HStack, TextInput} from '@astryxdesign/react-native';

<>
  <Button
    label="Open edit profile"
    variant="secondary"
    onClick={handleClick}
  />
  <BottomSheet
    purpose="form"
    label="Edit profile"
    isOpen={false}
    onOpenChange={setIsOpen}
  >
    <TextInput
      label="Display name"
      value="Robin"
      onChange={setValue}
    />
    <HStack gap={2} hAlign="end">
      <Button
        label="Cancel"
        variant="secondary"
        onClick={onClose}
      />
      <Button label="Save" onClick={onClose} />
    </HStack>
  </BottomSheet>
</>
`,
    },
  ],
};
