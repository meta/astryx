// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {View} from 'react-native';
import {Button} from '../Button/Button';
import {defineExamples} from '../examples/defineExamples';
import type {ComponentStory, ExampleState} from '../examples/types';
import {seed} from '../examples/seed';
import {BottomSheet, type BottomSheetProps} from './BottomSheet';
import {BOTTOM_SHEET_CONTRACT} from './BottomSheet.contract';
import type {BottomSheetBodyProps} from './BottomSheet.shared';
import {useBottomSheetStyles} from './BottomSheet.styles';
import {
  CommentField,
  CommentsSheetSample,
  DiscardSample,
  NestedSample,
  ProfileFields,
  SampleIntro,
  SampleRows,
  SearchHeader,
  ShareStackSample,
  SheetExit,
  StackSample,
  StepFlowSample,
} from './internal/samples';

// The manifest's demoDefaults put a Section (another batch, not exported yet) in `children`, so the seed is
// restricted to the non-slot props (isOpen, label, height) and the content is an internal stand-in. Snap points are
// viewport fractions here (core's '96px' peek is approximated by a fraction of the window).
const SEEDABLE = {
  ...BOTTOM_SHEET_CONTRACT,
  core: Object.fromEntries(
    Object.entries(BOTTOM_SHEET_CONTRACT.core).filter(
      ([prop]) => prop !== 'children',
    ),
  ),
};

/**
 * A trigger plus one sheet whose isOpen lives in the example state. A `form` or `required` sheet (the example's own
 * purpose, a state, or the props panel) ends in a visible way out (SheetExit), since its purpose hides the gestures.
 */
function sheet(
  label: string,
  content: React.ReactNode,
  extra: Partial<BottomSheetProps> = {},
) {
  return (
    props: Partial<BottomSheetProps>,
    state: ExampleState<BottomSheetProps>,
  ) => {
    const [isOpen, setOpen] = state.useValue('isOpen', false);
    const purpose = props.purpose ?? extra.purpose;
    return (
      <SheetFrame>
        <Button
          label={`Open ${label.toLowerCase()}`}
          variant="secondary"
          onClick={() => setOpen(true)}
        />
        <BottomSheet
          {...extra}
          {...props}
          label={props.label ?? label}
          isOpen={isOpen ?? false}
          onOpenChange={setOpen}>
          {purpose === 'form' || purpose === 'required' ? (
            <SheetBody>
              {content}
              <SheetExit purpose={purpose} onClose={() => setOpen(false)} />
            </SheetBody>
          ) : (
            content
          )}
        </BottomSheet>
      </SheetFrame>
    );
  };
}

function SheetBody({children}: {children: React.ReactNode}): React.JSX.Element {
  const styles = useBottomSheetStyles();
  return <View style={styles.sample.list}>{children}</View>;
}

function SheetFrame({
  children,
}: {
  children: React.ReactNode;
}): React.JSX.Element {
  const styles = useBottomSheetStyles();
  return <View style={styles.sample.column}>{children}</View>;
}

/** An example moved off the page into the Storybook: its props and render, shared by its closed and open stories. */
type MovedExample = {
  props: Partial<BottomSheetProps>;
  render: NonNullable<ComponentStory<BottomSheetProps>['render']>;
};

/** Collapsible to half the screen Moved off the page into the Storybook. */
const COLLAPSIBLE_HALF: MovedExample = {
  props: {height: 'tall', snapPoints: [0.5]},
  render: sheet(
    'Nearby places',
    <SampleRows title="Nearby places" count={12} prefix="Place" />,
  ),
};

/** Hug height (fits content) Moved off the page into the Storybook. */
const HUG: MovedExample = {
  props: {height: 'hug'},
  render: sheet(
    'Share',
    <SampleIntro title="Share" body="Copy link · Message · Email" />,
  ),
};

/** Long scrolling content Moved off the page into the Storybook. */
const LONG_SCROLLING: MovedExample = {
  props: {height: 'hug'},
  render: sheet(
    'Release notes',
    <SampleRows title="Release notes" count={30} prefix="Change" />,
  ),
};

/** Detail sheet inside the list sheet that opens it Moved off the page into the Storybook. */
const NESTED_DETAIL: MovedExample = {
  props: {},
  render: (props, state) => {
    const [isOpen, setOpen] = state.useValue('isOpen', false);
    return (
      <NestedSample
        props={props}
        isListOpen={isOpen ?? false}
        setListOpen={setOpen}
      />
    );
  },
};

/** Deep link into a stack (several sheets open in one update) Moved off the page into the Storybook. */
const DEEP_LINK: MovedExample = {
  props: {},
  render: props => (
    <StackSample
      initial={{
        list: props.isOpen === true,
        order: props.isOpen === true,
        edit: props.isOpen === true,
      }}
    />
  ),
};

/** Mobile keyboard Moved off the page into the Storybook. */
const KEYBOARD: MovedExample = {
  props: {height: 'tall'},
  render: sheet('Add a comment', <CommentField />),
};

/** No scrim Moved off the page into the Storybook. */
const NO_SCRIM: MovedExample = {
  props: {hasScrim: false},
  render: sheet(
    'Nearby places',
    <SampleRows title="Nearby places" count={4} prefix="Place" />,
  ),
};

/** Pinned header and a controlled stop. Moved off the page into the Storybook. */
const PINNED_HEADER_DETENTS: MovedExample = {
  props: {height: 'tall', snapPoints: [0.14, 0.5], detentIndex: 2},
  render: (props, state) => {
    const [isOpen, setOpen] = state.useValue('isOpen', false);
    const [detentIndex, setDetentIndex] = state.useValue(
      'detentIndex',
      props.detentIndex ?? 2,
    );
    return (
      <SheetFrame>
        <Button
          label="Open places"
          variant="secondary"
          onClick={() => setOpen(true)}
        />
        <BottomSheet
          {...props}
          label={props.label ?? 'Places'}
          isOpen={isOpen ?? false}
          onOpenChange={setOpen}
          detentIndex={detentIndex ?? 2}
          onDetentChange={setDetentIndex}
          header={
            <SearchHeader
              onFocus={() => setDetentIndex(0)}
              onDone={() => setOpen(false)}
            />
          }>
          <SampleRows count={12} prefix="Place" />
        </BottomSheet>
      </SheetFrame>
    );
  },
};

/** Pinned footer. Moved off the page into the Storybook. */
const PINNED_FOOTER: MovedExample = {
  props: {height: 'tall'},
  render: (props, state) => {
    const [isOpen, setOpen] = state.useValue('isOpen', false);
    return (
      <SheetFrame>
        <Button
          label="Open places"
          variant="secondary"
          onClick={() => setOpen(true)}
        />
        <BottomSheet
          {...props}
          label={props.label ?? 'Places'}
          isOpen={isOpen ?? false}
          onOpenChange={setOpen}
          footer={
            <>
              <View style={{flex: 1}}>
                <Button
                  label="Clear all"
                  variant="secondary"
                  size="lg"
                  width="fill"
                  onClick={() => undefined}
                />
              </View>
              <View style={{flex: 1}}>
                <Button
                  label="Done"
                  size="lg"
                  width="fill"
                  onClick={() => setOpen(false)}
                />
              </View>
            </>
          }>
          <SampleRows count={12} prefix="Place" />
        </BottomSheet>
      </SheetFrame>
    );
  },
};

/** A comments composer in a tall sheet's footer (the Comments case). Moved off the page into the Storybook. */
const COMMENTS_FOOTER: MovedExample = {
  props: {height: 'tall'},
  render: (props, state) => {
    const [isOpen, setOpen] = state.useValue('isOpen', false);
    return (
      <SheetFrame>
        <Button
          label="Open comments"
          variant="secondary"
          onClick={() => setOpen(true)}
        />
        <CommentsSheetSample
          props={props}
          isOpen={isOpen ?? false}
          setOpen={setOpen}
        />
      </SheetFrame>
    );
  },
};

/** Ask before discarding. Moved off the page into the Storybook. */
const DISMISS_ATTEMPT: MovedExample = {
  props: {purpose: 'form'},
  render: (props, state) => {
    const [isOpen, setOpen] = state.useValue('isOpen', false);
    return (
      <DiscardSample props={props} isOpen={isOpen ?? false} setOpen={setOpen} />
    );
  },
};

/** The drawn sheet over native bars: `presentation` is the iOS view's prop (BottomSheetBodyProps), spread into the example's props. */
const DRAWN_OVER_BARS: Partial<BottomSheetBodyProps> = {
  presentation: 'drawn',
  height: 'capped',
};

export const examples = defineExamples<BottomSheetProps>({
  name: 'BottomSheet',
  status: 'partial',
  gaps: [
    {
      kind: 'platform',
      text: 'Native sheet (iOS, only with the platform package’s presentation host, e.g. NativePresentationProvider; otherwise the drawn sheet below): UIKit draws the container, so the theme’s surface, radius and shadow do not apply there. Presentations are queued one at a time (UIKit refuses a presentation during another transition): sheets opened in one update rise one after another, a replaced sheet closes before the next rises, and closing a covered sheet takes the sheets above it with it (they rise again while still open). A covered sheet keeps its own detent: UIKit dims it and steps it back behind the new sheet from the large detent; a covered partial-height sheet is tucked out of view, even under a shorter sheet (iOS 27 simulator: the nested menu’s Share sheet under Add to collection). So on iOS a covered partial-height sheet is not seen at all, where core’s (and the drawn sheet) recedes in place, dimmed. The card effect behind a full-height sheet over the page was not observed. A hug sheet waits one layout pass for its measurement before it rises. The heights crossing to UIKit leave out the bottom safe area; that reading, iOS 26 glass and keyboard avoidance are simulator observations at most. Stop changes reach onDetentChange and a blocked swipe or tap outside a form sheet reaches onDismissAttempt; the confirm-discard prompt itself is the app’s (no action-sheet preset). Android has no native sheet (Material’s BottomSheetDialog is not bridged).',
    },
    {
      kind: 'missing',
      text: 'Drawn sheet: it imitates the iOS sheet — springs in UIKit’s response/damping form (critically damped, 0.5 s: the system’s smooth spring, not measured from UISheetPresentationController), rubber band, scrim tied to position — but cannot scale the page behind it (no card effect: it lives in its own window) and draws no glass.',
    },
    {
      kind: 'missing',
      text: "Snap points are viewport fractions only: core’s '<n>%' and '<n>px' strings have no portable form in the contract (a number array), so a fixed-height peek is approximated by a fraction of the window.",
    },
    {
      kind: 'platform',
      text: 'The drag between stops, the fling (one stop per fling, iOS-style; core projects the throw and may skip a stop), the body-to-sheet hand-off at the content’s top and the native-driver motion are unverified on a device; the sheet translates to a lower stop instead of resizing its scroll area (core resizes it), so content below the visible part is not scrollable until the sheet is back at its top stop, as on iOS.',
    },
    {
      kind: 'missing',
      text: 'Body drags: the content’s native scroll view is off whenever the sheet owns body drags (below the top stop, and at the top stop while the content is at its top), because a JavaScript claim cannot take a touch back from a native scroll view. In those states an upward drag past full height scrolls the content from JavaScript, and the coast after a release is a timed scroll to UIKit’s projected stop, not the platform’s own deceleration. Once the content has scrolled away from its top it scrolls natively, and a drag that scrolls it back to its top does not continue into the sheet in the same touch (lift and pull again); a native sheet hands over mid-drag. In a modal sheet whose drag runs in JavaScript the panel holds a body touch no control claimed on start (React Native’s Modal host claims every such touch otherwise, and then nothing inside is asked about the moves); so inside a modal sheet a view that claims a touch only on its first moves (a JavaScript swipe row) does not get it, as in any React Native Modal.',
    },
    {
      kind: 'missing',
      text: 'Keyboard (drawn sheet): a tall sheet with a footer keeps its place (at a lower stop it goes to its top stop while the keyboard shows, as UIKit’s sheet does, and returns on hide) and its footer rides the keyboard (a KeyboardAccessoryView: the body shrinks above it; with the platform’s keyboard dock the footer follows an interactive dismissal); any other sheet rises as a whole by the part of the window the keyboard covers (none when the window itself shrank). On iOS both move on the keyboard’s own duration and curve; Android moves at the end of the keyboard’s change (it sends no curve), and there too a tall sheet with a footer no longer lifts: its footer pads by the overlap the sheet computes from its settled stop (not a window measurement, which a moving panel would make stale). It does not scroll a focused field into view; core does that only for a fully expanded tall sheet. Unverified on a device, Android’s window resizing included.',
    },
    {
      kind: 'platform',
      text: 'Ahead of core: hasCloseButton (an info sheet without a header draws Close beside the grabber; false when the content ends in its own Cancel), header (pinned above the scrolling body; a sheet with one draws no Close), footer (pinned below it: core’s Tokenizer and PowerSearch sheets pin their actions there in their own markup), detentIndex/onDetentChange (the stop as an index, tallest first; stops closer than the merge distance count as one, so an index can name fewer stops than snapPoints lists) and onDismissAttempt. A no-scrim sheet still presents in the route-level layer, above screens the app pushes (no in-screen presentation), and a non-dismissible sheet that is not a form or an alert dialog does not exist (the Maps ledger).',
    },
    {
      kind: 'platform',
      text: 'Stacking: a covered drawn sheet recedes (core’s 0.96 / 0.92 scale and lift) on the settle spring and also dims, as UIKit dims a covered page sheet (core dims the page once and leaves covered sheets undimmed). Under Reduce Motion it only dims. A covered native sheet is the system’s: see the native sheet gap.',
    },
    {
      kind: 'platform',
      text: 'Replacing (core’s replace handoff): when exactly one sheet closes and one opens in the same update and the closing sheet was on top, the new sheet replaces it: it rises above the retained sheet, which moves down to its top edge if taller and then fades; the scrim holds and focus moves in, and closing the flow returns focus to its opener. Core also requires the move to come from a control inside the closing sheet; here any such update pairs (no DOM containment to test). Native: UIKit presents the new sheet over the retained one (which fades out beneath it) and Back dismisses it; the drawn sheet runs core’s motion on the present spring and the theme’s medium fade.',
    },
    {
      kind: 'platform',
      text: 'BottomSheetSwitcher and sheetId are removed, following core’s deprecation (core CHANGELOG 0.7.5; api-report @deprecated): give each step its own BottomSheet.',
    },
    {
      kind: 'missing',
      text: 'Focus into a scrim sheet is left to the system Modal (TalkBack moved it in the emulator inspection; VoiceOver not measured); a no-scrim sheet moves it to its name (iOS) or Close. On iOS the name is a heading element laid over the handle strip (a frame the panel’s width; the handle is not otherwise an element), so VoiceOver’s cursor sits on the grab bar when it reads the title. Focus returns to the library press control (Button, IconButton, ToggleButton, Item) activated last before the sheet opened, after the exit motion: the sheet holds no ref to its opener, so an opener that is not a library press control gets no focus return. Whether VoiceOver/TalkBack land there is not measured.',
    },
  ],
  nativeAdditions: ['native iOS sheet', 'detents'],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'Basic',
      description:
        'States: open; form (purpose="form": a swipe on the handle and a scrim tap do not close it, by design, so typed input is never thrown away; Android back and the escape gesture do, or report onDismissAttempt when the app gives one, so it can ask first); required (nothing closes it but the app); flush (no padding).',
      props: {...seed<BottomSheetProps>('BottomSheet', SEEDABLE)},
      source: [
        '<>',
        '  <Button',
        '    label="Open filters"',
        '    variant="secondary"',
        '    onClick={() => …}',
        '  />',
        '  <BottomSheet',
        '    isOpen={false}',
        '    label="Filters"',
        '    height="hug"',
        '    onOpenChange={setIsOpen}',
        '  >',
        '    <Heading level={3}>Filters</Heading>',
        '    <Text>',
        '      Adjust the properties below, then open the preview.',
        '    </Text>',
        '  </BottomSheet>',
        '</>',
      ].join('\n'),
      render: sheet(
        'Filters',
        <SampleIntro
          title="Filters"
          body="Adjust the properties below, then open the preview."
        />,
      ),
    },
    {
      id: 'tall-list',
      title: 'Tall sheet (a list)',
      props: {height: 'tall'},
      source: [
        '<>',
        '  <Button',
        '    label="Open nearby places"',
        '    variant="secondary"',
        '    onClick={() => …}',
        '  />',
        '  <BottomSheet',
        '    height="tall"',
        '    label="Nearby places"',
        '    isOpen={false}',
        '    onOpenChange={setIsOpen}',
        '  >',
        '    <Heading level={3}>Nearby places</Heading>',
        '    <Text>Place 1</Text>',
        '    <Text>Place 2</Text>',
        '    <Text>Place 3</Text>',
        '    {/* …and 9 more Text like these */}',
        '  </BottomSheet>',
        '</>',
      ].join('\n'),
      render: sheet(
        'Nearby places',
        <SampleRows title="Nearby places" count={12} prefix="Place" />,
      ),
    },
    {
      id: 'peek-working-full',
      title: 'A peek, a working height, and full',
      description:
        'snapPoints={[0.12, 0.5]}: a peek about core’s 96 px tall (a fraction of the window here), a half-screen working stop and the full height; it opens at the peek, its first snap point (detentIndex picks another). At the peek the scrim thins.',
      props: {height: 'tall', snapPoints: [0.12, 0.5]},
      source: [
        '<>',
        '  <Button',
        '    label="Open route"',
        '    variant="secondary"',
        '    onClick={() => …}',
        '  />',
        '  <BottomSheet',
        '    height="tall"',
        '    snapPoints={[0.12, 0.5]}',
        '    label="Route"',
        '    isOpen={false}',
        '    onOpenChange={setIsOpen}',
        '  >',
        '    <Heading level={3}>Route</Heading>',
        '    <Text>12 min · 3.4 km</Text>',
        '  </BottomSheet>',
        '</>',
      ].join('\n'),
      render: sheet(
        'Route',
        <SampleIntro title="Route" body="12 min · 3.4 km" />,
      ),
    },
    {
      id: 'stacked',
      title: 'Stacked: a nested menu opens over its parent',
      description:
        'Each row opens its sub-menu over the sheet it came from, which stays open beneath it; Back returns one level.',
      props: {},
      source: [
        '<>',
        '  <Button',
        '    label="Share photo"',
        '    icon="share"',
        '    variant="secondary"',
        '    onClick={() => …}',
        '  />',
        '  <BottomSheet',
        '    isOpen={false}',
        '    onOpenChange={setIsOpen}',
        '    label="Share"',
        '    height="capped"',
        '  >',
        '    <Heading level={3}>Share</Heading>',
        '    <HStack gap={3} vAlign="center">',
        '      <Icon icon="photo" color="secondary" />',
        '      <VStack gap={0.5}>',
        '        <Text weight="semibold">Lake at dawn</Text>',
        '        <Text type="supporting" color="secondary">',
        '          Photo · 4.2 MB',
        '        </Text>',
        '      </VStack>',
        '    </HStack>',
        '    <List hasDividers edge="flush">',
        '      <ListItem',
        '        label="Copy link"',
        '        startContent={<Icon icon="copy" color="secondary" />}',
        '        onClick={() => …}',
        '      />',
        '      <ListItem',
        '        label="Send in a message"',
        '        startContent={<Icon icon="send" color="secondary" />}',
        '        onClick={() => …}',
        '      />',
        '      <ListItem',
        '        label="Add to collection"',
        '        description="1 selected"',
        '        startContent={<Icon icon="bookmark" color="secondary" />}',
        '        endContent={<Icon icon="chevronRight" color="tertiary" size="sm" />}',
        '        onClick={() => …}',
        '      />',
        '    </List>',
        '  </BottomSheet>',
        '  <BottomSheet',
        '    isOpen={false}',
        '    onOpenChange={setIsOpen}',
        '    label="Add to collection"',
        '    height="hug"',
        '  >',
        '    <Button',
        '      label="Share"',
        '      icon="chevronLeft"',
        '      variant="ghost"',
        '      size="sm"',
        '      onClick={onBack}',
        '    />',
        '    <Heading level={2}>Add to collection</Heading>',
        '    <List hasDividers edge="flush">',
        '      <ListItem',
        '        label="Summer trips"',
        '        description="24 items"',
        '        startContent={<Icon icon="grid" color="secondary" />}',
        '        endContent={<Icon icon="check" color="accent" />}',
        '        isSelected',
        '        onClick={() => …}',
        '      />',
        '      <ListItem',
        '        label="Recipes"',
        '        description="12 items"',
        '        startContent={<Icon icon="grid" color="secondary" />}',
        '        isSelected={false}',
        '        onClick={() => …}',
        '      />',
        '      <ListItem',
        '        label="Design ideas"',
        '        description="38 items"',
        '        startContent={<Icon icon="grid" color="secondary" />}',
        '        isSelected={false}',
        '        onClick={() => …}',
        '      />',
        '      <ListItem',
        '        label="New collection"',
        '        startContent={<Icon icon="plus" color="accent" />}',
        '        onClick={() => …}',
        '      />',
        '    </List>',
        '    <Button label="Done" width="fill" onClick={() => …} />',
        '  </BottomSheet>',
        '  <BottomSheet',
        '    isOpen={false}',
        '    onOpenChange={() => …}',
        '    label="New collection"',
        '    height="hug"',
        '    purpose="form"',
        '    onDismissAttempt={() => …}',
        '  >',
        '    <Heading level={3}>New collection</Heading>',
        '    <TextInput',
        '      label="Name"',
        '      placeholder="Weekend hikes"',
        '      value=""',
        '      onChange={setValue}',
        '    />',
        '    <HStack gap={2} hAlign="between">',
        '      <Button',
        '        label="Cancel"',
        '        variant="secondary"',
        '        onClick={() => …}',
        '      />',
        '      <Button label="Create" onClick={create} />',
        '    </HStack>',
        '  </BottomSheet>',
        '  <AlertDialog',
        '    isOpen={false}',
        '    onOpenChange={setIsOpen}',
        '    title="Discard this collection?"',
        '    actions={[',
        '      {',
        '        label: "Discard",',
        '        variant: "destructive",',
        '        onClick: discard,',
        '      },',
        '    ]}',
        '    cancelLabel="Keep Editing"',
        '  />',
        '</>',
      ].join('\n'),
      render: props => (
        <ShareStackSample
          initial={{
            share: props.isOpen === true,
            collection: props.isOpen === true,
            create: false,
          }}
        />
      ),
    },
    {
      id: 'multi-step',
      title: 'Multi-step flow: each step replaces the last',
      description:
        'One value names the open step: Continue and Back hand one sheet over to the next (core’s replace handoff); Done or Close ends the flow.',
      props: {},
      source: [
        '<>',
        '  <Button',
        '    label="Book a table"',
        '    icon="calendar"',
        '    variant="secondary"',
        '    onClick={() => …}',
        '  />',
        '  <BottomSheet',
        '    isOpen={false}',
        '    onOpenChange={() => …}',
        '    label="Choose a time"',
        '    height="tall"',
        '  >',
        '    <HStack gap={2} hAlign="between" vAlign="center">',
        '      <Text type="supporting" color="secondary">1 of 3</Text>',
        '    </HStack>',
        '    <Heading level={2}>Choose a time</Heading>',
        '    <SegmentedControl',
        '      label="Guests"',
        '      value="2"',
        '      onChange={setValue}',
        '    >',
        '      <SegmentedControlItem label="1" value="1" />',
        '      <SegmentedControlItem label="2" value="2" />',
        '      <SegmentedControlItem label="3" value="3" />',
        '      <SegmentedControlItem label="4" value="4" />',
        '      <SegmentedControlItem label="5+" value="5+" />',
        '    </SegmentedControl>',
        '    <RadioList',
        '      label="Tonight"',
        '      value="7:00"',
        '      onChange={setValue}',
        '    >',
        '      <RadioListItem label="6:00 PM" value="6:00" />',
        '      <RadioListItem label="6:30 PM" value="6:30" />',
        '      <RadioListItem label="7:00 PM" value="7:00" />',
        '      <RadioListItem label="7:30 PM" value="7:30" />',
        '      <RadioListItem label="8:00 PM" value="8:00" />',
        '    </RadioList>',
        '    <Button label="Continue" width="fill" onClick={() => …} />',
        '  </BottomSheet>',
        '  <BottomSheet',
        '    isOpen={false}',
        '    onOpenChange={() => …}',
        '    label="Your details"',
        '    height="tall"',
        '  >',
        '    <HStack gap={2} hAlign="between" vAlign="center">',
        '      <Button',
        '        label="Back"',
        '        icon="chevronLeft"',
        '        variant="ghost"',
        '        size="sm"',
        '        onClick={onBack}',
        '      />',
        '      <Text type="supporting" color="secondary">2 of 3</Text>',
        '    </HStack>',
        '    <Heading level={2}>Your details</Heading>',
        '    <TextInput',
        '      label="Name"',
        '      value="Robin"',
        '      onChange={setValue}',
        '    />',
        '    <TextInput',
        '      label="Note for the restaurant"',
        '      placeholder="Window seat, high chair…"',
        '      value=""',
        '      onChange={setValue}',
        '      isOptional',
        '    />',
        '    <Button label="Continue" width="fill" onClick={() => …} />',
        '  </BottomSheet>',
        '  <BottomSheet',
        '    isOpen={false}',
        '    onOpenChange={() => …}',
        '    label="Review"',
        '    height="tall"',
        '  >',
        '    <HStack gap={2} hAlign="between" vAlign="center">',
        '      <Button',
        '        label="Back"',
        '        icon="chevronLeft"',
        '        variant="ghost"',
        '        size="sm"',
        '        onClick={onBack}',
        '      />',
        '      <Text type="supporting" color="secondary">3 of 3</Text>',
        '    </HStack>',
        '    <Heading level={2}>Review</Heading>',
        '    <List hasDividers edge="flush">',
        '      <ListItem',
        '        label="Guests"',
        '        endContent={<Text color="secondary">2</Text>}',
        '      />',
        '      <ListItem',
        '        label="Time"',
        '        endContent={<Text color="secondary">Tonight, 7:00 PM</Text>}',
        '      />',
        '      <ListItem',
        '        label="Name"',
        '        endContent={<Text color="secondary">Robin</Text>}',
        '      />',
        '    </List>',
        '    <Button label="Done" width="fill" onClick={() => …} />',
        '  </BottomSheet>',
        '</>',
      ].join('\n'),
      render: props => (
        <StepFlowSample initial={props.isOpen === true ? 'time' : null} />
      ),
    },
    {
      id: 'drawn-over-bars',
      title: 'Drawn sheet over native bars',
      description:
        'presentation="drawn": the library draws the sheet itself (its surface, radius, shadow and scrim from the theme) even where the app provides a native sheet host, so it is the same sheet over a screen whose bars are the system\'s. Compare it with the Basic example, which takes the native sheet where one is available.',
      props: {...DRAWN_OVER_BARS},
      source: [
        '<>',
        '  <Button',
        '    label="Open sort options"',
        '    variant="secondary"',
        '    onClick={() => …}',
        '  />',
        '  <BottomSheet',
        '    presentation="drawn"',
        '    height="capped"',
        '    label="Sort options"',
        '    isOpen={false}',
        '    onOpenChange={setIsOpen}',
        '  >',
        '    <Heading level={3}>Sort options</Heading>',
        '    <Text>Option 1</Text>',
        '    <Text>Option 2</Text>',
        '    <Text>Option 3</Text>',
        '    {/* …and 6 more Text like these */}',
        '  </BottomSheet>',
        '</>',
      ].join('\n'),
      render: sheet(
        'Sort options',
        <SampleRows title="Sort options" count={9} prefix="Option" />,
        {...DRAWN_OVER_BARS},
      ),
    },
    {
      id: 'protect-form',
      title: 'Protect form input',
      description:
        'purpose="form": Android back and the escape gesture close it (with onDismissAttempt they report an attempt instead, like a swipe or a scrim tap, so the app can ask); the scrim and the swipe do not, by design: a stray swipe must not throw away what was typed, so a drag below the sheet resists and springs back. Focus the field to see the sheet rise above the keyboard. While a screen reader runs it also shows a Close button.',
      props: {purpose: 'form'},
      source: [
        '<>',
        '  <Button',
        '    label="Open edit profile"',
        '    variant="secondary"',
        '    onClick={() => …}',
        '  />',
        '  <BottomSheet',
        '    purpose="form"',
        '    label="Edit profile"',
        '    isOpen={false}',
        '    onOpenChange={setIsOpen}',
        '  >',
        '    <TextInput',
        '      label="Display name"',
        '      value="Robin"',
        '      onChange={setValue}',
        '    />',
        '    <HStack gap={2} hAlign="end">',
        '      <Button',
        '        label="Cancel"',
        '        variant="secondary"',
        '        onClick={onClose}',
        '      />',
        '      <Button label="Save" onClick={onClose} />',
        '    </HStack>',
        '  </BottomSheet>',
        '</>',
      ].join('\n'),
      render: sheet('Edit profile', <ProfileFields />),
    },
  ],
  stories: [
    {id: 'open', label: 'Open', props: {isOpen: true}},
    {
      id: 'form',
      label: 'Form purpose, open',
      props: {isOpen: true, purpose: 'form'},
    },
    {
      id: 'required',
      label: 'Required purpose, open',
      props: {isOpen: true, purpose: 'required'},
    },
    {id: 'flush', label: 'No padding, open', props: {isOpen: true, padding: 0}},
    {
      id: 'tall-list-open',
      label: 'Tall list, open',
      example: 'tall-list',
      props: {isOpen: true},
    },
    {
      id: 'peek-working-full-open',
      label: 'Peek, working height and full, open',
      example: 'peek-working-full',
      props: {isOpen: true},
    },
    {
      id: 'stacked-open',
      label: 'Stacked menu, open',
      example: 'stacked',
      props: {isOpen: true},
    },
    {
      id: 'multi-step-open',
      label: 'Multi-step flow, open',
      example: 'multi-step',
      props: {isOpen: true},
    },
    {
      id: 'protect-form-open',
      label: 'Protect form input, open',
      example: 'protect-form',
      props: {isOpen: true},
    },
    {
      id: 'drawn-over-bars-open',
      label: 'Drawn sheet over native bars, open',
      example: 'drawn-over-bars',
      props: {isOpen: true},
    },
    {
      id: 'collapsible-half',
      label: 'Collapsible to half the screen',
      ...COLLAPSIBLE_HALF,
      props: {...COLLAPSIBLE_HALF.props, isOpen: false},
    },
    {
      id: 'collapsible-half-open',
      label: 'Collapsible to half, open',
      ...COLLAPSIBLE_HALF,
      props: {...COLLAPSIBLE_HALF.props, isOpen: true},
    },
    {
      id: 'hug',
      label: 'Hug height (fits content)',
      ...HUG,
      props: {...HUG.props, isOpen: false},
    },
    {
      id: 'hug-open',
      label: 'Hug height, open',
      ...HUG,
      props: {...HUG.props, isOpen: true},
    },
    {
      id: 'long-scrolling',
      label: 'Long scrolling content',
      ...LONG_SCROLLING,
      props: {...LONG_SCROLLING.props, isOpen: false},
    },
    {
      id: 'long-scrolling-open',
      label: 'Long scrolling content, open',
      ...LONG_SCROLLING,
      props: {...LONG_SCROLLING.props, isOpen: true},
    },
    {
      id: 'nested-detail',
      label: 'Detail sheet inside the list sheet that opens it',
      ...NESTED_DETAIL,
      props: {...NESTED_DETAIL.props, isOpen: false},
    },
    {
      id: 'nested-detail-open',
      label: 'Detail inside a list sheet, open',
      ...NESTED_DETAIL,
      props: {...NESTED_DETAIL.props, isOpen: true},
    },
    {
      id: 'deep-link',
      label: 'Deep link into a stack (several sheets open in one update)',
      ...DEEP_LINK,
      props: {...DEEP_LINK.props, isOpen: false},
    },
    {
      id: 'deep-link-open',
      label: 'Deep link into a stack, open',
      ...DEEP_LINK,
      props: {...DEEP_LINK.props, isOpen: true},
    },
    {
      id: 'keyboard',
      label: 'Mobile keyboard',
      ...KEYBOARD,
      props: {...KEYBOARD.props, isOpen: false},
    },
    {
      id: 'keyboard-open',
      label: 'Mobile keyboard, open',
      ...KEYBOARD,
      props: {...KEYBOARD.props, isOpen: true},
    },
    {
      id: 'no-scrim',
      label: 'No scrim',
      ...NO_SCRIM,
      props: {...NO_SCRIM.props, isOpen: false},
    },
    {
      id: 'no-scrim-open',
      label: 'No scrim, open',
      ...NO_SCRIM,
      props: {...NO_SCRIM.props, isOpen: true},
    },
    {
      id: 'pinned-header-detents',
      label: 'Pinned header and a controlled stop',
      ...PINNED_HEADER_DETENTS,
      props: {...PINNED_HEADER_DETENTS.props, isOpen: false},
    },
    {
      id: 'pinned-header-detents-open-peek',
      label: 'Pinned header, open at the peek',
      ...PINNED_HEADER_DETENTS,
      props: {...PINNED_HEADER_DETENTS.props, isOpen: true},
    },
    {
      id: 'pinned-header-detents-open-half',
      label: 'Pinned header, open at half',
      ...PINNED_HEADER_DETENTS,
      props: {...PINNED_HEADER_DETENTS.props, isOpen: true, detentIndex: 1},
    },
    {
      id: 'pinned-footer',
      label: 'Pinned footer',
      ...PINNED_FOOTER,
      props: {...PINNED_FOOTER.props, isOpen: false},
    },
    {
      id: 'pinned-footer-open',
      label: 'Pinned footer, open',
      ...PINNED_FOOTER,
      props: {...PINNED_FOOTER.props, isOpen: true},
    },
    {
      id: 'comments-footer',
      label: 'Comments composer in the footer',
      ...COMMENTS_FOOTER,
      props: {...COMMENTS_FOOTER.props, isOpen: false},
    },
    {
      id: 'comments-footer-open',
      label: 'Comments composer in the footer, open',
      ...COMMENTS_FOOTER,
      props: {...COMMENTS_FOOTER.props, isOpen: true},
    },
    {
      id: 'comments-footer-medium-open',
      label: 'Comments composer in the footer, medium detent, open',
      ...COMMENTS_FOOTER,
      props: {
        ...COMMENTS_FOOTER.props,
        height: 'capped',
        snapPoints: [0.5, 1],
        isOpen: true,
      },
    },
    {
      id: 'dismiss-attempt',
      label: 'Ask before discarding',
      ...DISMISS_ATTEMPT,
      props: {...DISMISS_ATTEMPT.props, isOpen: false},
    },
    {
      id: 'dismiss-attempt-open',
      label: 'Ask before discarding, open',
      ...DISMISS_ATTEMPT,
      props: {...DISMISS_ATTEMPT.props, isOpen: true},
    },
    {
      id: 'long-label',
      label: 'Long title',
      props: {
        isOpen: true,
        label:
          'Filters for the shared quarterly planning workspace, including archived projects and teams',
      },
      render: sheet(
        'Filters',
        <SampleIntro
          title="Filters for the shared quarterly planning workspace, including archived projects and teams"
          body="Adjust the properties below, then open the preview."
        />,
      ),
    },
    {
      id: 'unbroken-word',
      label: 'Unbroken URL in the content',
      props: {isOpen: true, label: 'Link'},
      render: sheet(
        'Link',
        <SampleIntro
          title="Link"
          body="https://photos.example.com/library/albums/2026-summer-holiday/IMG_20260714_183205_HDR_portrait_original.heic"
        />,
      ),
    },
    {
      id: 'non-latin',
      label: 'Chinese and Arabic',
      props: {isOpen: true, label: '筛选条件'},
      render: sheet(
        '筛选条件',
        <SampleIntro
          title="筛选条件 · مرشحات"
          body="مرحبا بالعالم — 调整下面的属性，然后打开预览。"
        />,
      ),
    },
    {
      id: 'empty',
      label: 'Empty content',
      props: {isOpen: true, label: 'Empty'},
      render: sheet('Empty', null),
    },
    {
      id: 'capped-open',
      label: 'Capped height, open',
      example: 'tall-list',
      props: {isOpen: true, height: 'capped'},
    },
    {
      id: 'hundred-rows',
      label: 'A hundred rows, open',
      props: {isOpen: true, height: 'tall'},
      render: sheet(
        'Contacts',
        <SampleRows title="Contacts" count={100} prefix="Contact" />,
      ),
    },
    {
      id: 'no-close-button',
      label: 'No close button, own Cancel, open',
      props: {isOpen: true, hasCloseButton: false},
      render: (props, state) => {
        const [isOpen, setOpen] = state.useValue('isOpen', false);
        return (
          <SheetFrame>
            <Button
              label="Open filters"
              variant="secondary"
              onClick={() => setOpen(true)}
            />
            <BottomSheet
              {...props}
              label={props.label ?? 'Filters'}
              isOpen={isOpen ?? false}
              onOpenChange={setOpen}>
              <SheetBody>
                <SampleIntro
                  title="Filters"
                  body="Adjust the properties below, then open the preview."
                />
                <Button
                  label="Cancel"
                  variant="secondary"
                  onClick={() => setOpen(false)}
                />
              </SheetBody>
            </BottomSheet>
          </SheetFrame>
        );
      },
    },
    {
      id: 'largest-padding',
      label: 'Largest padding, open',
      props: {isOpen: true, padding: 10},
    },
    {
      id: 'smallest-snap',
      label: 'Tiny peek stop, open',
      example: 'tall-list',
      props: {isOpen: true, snapPoints: [0.05]},
    },
    {
      id: 'largest-snap',
      label: 'Almost-full stop, open',
      example: 'tall-list',
      props: {isOpen: true, snapPoints: [0.95]},
    },
    {
      id: 'required-no-scrim',
      label: 'Required with no scrim, open',
      props: {isOpen: true, purpose: 'required', hasScrim: false},
    },
    {
      id: 'header-and-footer',
      label: 'Pinned header and footer, open',
      props: {isOpen: true, height: 'tall'},
      render: (props, state) => {
        const [isOpen, setOpen] = state.useValue('isOpen', false);
        return (
          <SheetFrame>
            <Button
              label="Open places"
              variant="secondary"
              onClick={() => setOpen(true)}
            />
            <BottomSheet
              {...props}
              label={props.label ?? 'Places'}
              isOpen={isOpen ?? false}
              onOpenChange={setOpen}
              header={
                <SearchHeader
                  onFocus={() => undefined}
                  onDone={() => setOpen(false)}
                />
              }
              footer={
                <Button
                  label="Done"
                  size="lg"
                  width="fill"
                  onClick={() => setOpen(false)}
                />
              }>
              <SampleRows count={24} prefix="Place" />
            </BottomSheet>
          </SheetFrame>
        );
      },
    },
  ],
});
