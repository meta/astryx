// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Doc-site sample compositions for BottomSheet (not exported). They use library exports and stand in for core's
 * placeholder components (FilterControls, PlaceList, …). Stacking a nested menu (ShareStackSample, StackSample) and the
 * multi-step flow that replaces one sheet with the next (StepFlowSample) are the two sheet patterns the doc site shows
 * apart. Action words come from the strings catalog; sample content (names, counts) is sample data.
 */
import React from 'react';
import {View} from 'react-native';
import {AlertDialog} from '../../AlertDialog/AlertDialog';
import {Button} from '../../Button/Button';
import {ChatComposer} from '../../Chat/ChatComposer';
import {Heading} from '../../Heading/Heading';
import {HStack} from '../../HStack/HStack';
import {formatMessage, useStrings} from '../../i18n/strings';
import {formatNumber} from '../../i18n/numbers';
import {Icon} from '../../Icon/Icon';
import {List} from '../../List/List';
import {ListItem} from '../../List/ListItem';
import {RadioList} from '../../RadioList/RadioList';
import {RadioListItem} from '../../RadioList/RadioListItem';
import {SegmentedControl} from '../../SegmentedControl/SegmentedControl';
import {SegmentedControlItem} from '../../SegmentedControl/SegmentedControlItem';
import {Text} from '../../Text/Text';
import {TextInput} from '../../TextInput/TextInput';
import {VStack} from '../../VStack/VStack';
import {BottomSheet, type BottomSheetProps} from '../BottomSheet';
import {useBottomSheetStyles} from '../BottomSheet.styles';

/**
 * A visible way out for a sheet whose purpose hides the swipe, the scrim and (for `required`) every gesture: a `form`
 * sheet ends in Cancel and Save, a `required` one in Done (rules R19). An `info` sheet needs none (it draws Close).
 */
export function SheetExit({
  purpose,
  onClose,
}: {
  purpose: BottomSheetProps['purpose'];
  onClose: () => void;
}): React.JSX.Element | null {
  const strings = useStrings();
  if (purpose === 'form') {
    return (
      <HStack gap={2} hAlign="end">
        <Button label={strings.cancel} variant="secondary" onClick={onClose} />
        <Button label={strings.save} onClick={onClose} />
      </HStack>
    );
  }
  if (purpose === 'required') {
    return <Button label={strings.done} width="fill" onClick={onClose} />;
  }
  return null;
}

/** Sample rows; `title` draws the sheet's visible heading first (a sheet's `label` is its accessible name only, as in core). */
export function SampleRows({
  count,
  prefix,
  title,
}: {
  count: number;
  prefix: string;
  title?: string;
}): React.JSX.Element {
  const styles = useBottomSheetStyles();
  return (
    <View style={styles.sample.list}>
      {title !== undefined ? <Heading level={3}>{title}</Heading> : null}
      {Array.from({length: count}, (_, index) => (
        <View key={index} style={styles.sample.row}>
          <Text>{`${prefix} ${index + 1}`}</Text>
        </View>
      ))}
    </View>
  );
}

export function SampleIntro({
  title,
  body,
}: {
  title: string;
  body: string;
}): React.JSX.Element {
  const styles = useBottomSheetStyles();
  return (
    <View style={styles.sample.column}>
      <Heading level={3}>{title}</Heading>
      <Text>{body}</Text>
    </View>
  );
}

/** A comment form for the keyboard example: focusing the field brings up the keyboard, which lifts the sheet. */
export function CommentField(): React.JSX.Element {
  const styles = useBottomSheetStyles();
  const [value, setValue] = React.useState('');
  return (
    <View style={styles.sample.list}>
      <Text>Focus the field: the sheet rises above the keyboard.</Text>
      <TextInput label="Comment" value={value} onChange={setValue} />
    </View>
  );
}

/**
 * A comments composer for a tall sheet's footer (the Comments case): the library's ChatComposer, compact; `onSend`
 * receives each sent comment (the story appends it to the body). The footer rides the keyboard through the sheet's
 * KeyboardAccessoryView.
 */
export function CommentsComposer({
  onSend,
}: {
  onSend: (comment: string) => void;
}): React.JSX.Element {
  const [draft, setDraft] = React.useState('');
  return (
    <View style={{flex: 1}}>
      <ChatComposer
        id="sheet-comments-composer"
        value={draft}
        onChange={setDraft}
        onSubmit={value => {
          if (value.trim() === '') {
            return;
          }
          onSend(value.trim());
          setDraft('');
        }}
        placeholder="Add a comment"
        density="compact"
      />
    </View>
  );
}

/** The comments-footer story's sheet: a tall sheet whose footer is the composer; sent comments join the body (each with an id). */
export function CommentsSheetSample({
  props,
  isOpen,
  setOpen,
}: {
  props: Partial<BottomSheetProps>;
  isOpen: boolean;
  setOpen: (open: boolean) => void;
}): React.JSX.Element {
  const [sent, setSent] = React.useState<string[]>([]);
  return (
    <BottomSheet
      {...props}
      label={props.label ?? 'Comments'}
      isOpen={isOpen}
      onOpenChange={setOpen}
      footer={
        <CommentsComposer
          onSend={comment => setSent(current => [...current, comment])}
        />
      }>
      <SampleRows count={8} prefix="Comment" />
      {sent.map((comment, index) => (
        <Text key={`${index}-${comment}`} id={`sheet-comment-${index}`}>
          {comment}
        </Text>
      ))}
    </BottomSheet>
  );
}

/** The form sheet example's fields: a real text field, so a form sheet's keyboard lift can be judged too. */
export function ProfileFields(): React.JSX.Element {
  const styles = useBottomSheetStyles();
  const [name, setName] = React.useState('Robin');
  return (
    <View style={styles.sample.list}>
      <TextInput label="Display name" value={name} onChange={setName} />
    </View>
  );
}

/** The share sheet's collections (sample data). */
const COLLECTIONS = [
  {id: 'trips', name: 'Summer trips', count: 24},
  {id: 'recipes', name: 'Recipes', count: 12},
  {id: 'design', name: 'Design ideas', count: 38},
];

/**
 * Stacking (core BottomSheet "Stacking"): a share sheet stacks an "Add to collection" sheet, which stacks a "New
 * collection" form. Each sheet keeps its own isOpen; the one beneath stays open, recedes and dims, and keeps its state
 * (the chosen collections survive a trip into the form). Dismissing the top sheet (Done, a swipe, the scrim, back or
 * the escape gesture) returns to the one beneath.
 */
export function ShareStackSample({
  initial,
}: {
  initial: {share: boolean; collection: boolean; create: boolean};
}): React.JSX.Element {
  const styles = useBottomSheetStyles();
  const strings = useStrings();
  const [isShareOpen, setShareOpen] = React.useState(initial.share);
  const [isCollectionOpen, setCollectionOpen] = React.useState(
    initial.collection,
  );
  const [isCreating, setCreating] = React.useState(initial.create);
  const [collections, setCollections] = React.useState(COLLECTIONS);
  const [chosen, setChosen] = React.useState<readonly string[]>(['trips']);
  const [name, setName] = React.useState('');
  const [isAskingDiscard, setAskingDiscard] = React.useState(false);
  const discard = () => {
    setName('');
    setCreating(false);
  };
  const toggle = (id: string) =>
    setChosen(current =>
      current.includes(id)
        ? current.filter(entry => entry !== id)
        : [...current, id],
    );
  const create = () => {
    const id = `new-${collections.length}`;
    setCollections(current => [
      ...current,
      {id, name: name.trim() || 'Untitled', count: 0},
    ]);
    setChosen(current => [...current, id]);
    setName('');
    setCreating(false);
  };
  return (
    <View style={styles.sample.column}>
      <Button
        label="Share photo"
        icon="share"
        variant="secondary"
        onClick={() => setShareOpen(true)}
      />
      <BottomSheet
        isOpen={isShareOpen}
        onOpenChange={setShareOpen}
        label="Share"
        height="capped">
        <View style={styles.sample.list}>
          <Heading level={3}>Share</Heading>
          <HStack gap={3} vAlign="center">
            <View style={styles.sample.thumbnail}>
              <Icon icon="photo" color="secondary" />
            </View>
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
              onClick={() => setShareOpen(false)}
            />
            <ListItem
              label="Send in a message"
              startContent={<Icon icon="send" color="secondary" />}
              onClick={() => setShareOpen(false)}
            />
            <ListItem
              label="Add to collection"
              description={`${chosen.length} selected`}
              startContent={<Icon icon="bookmark" color="secondary" />}
              endContent={
                <Icon icon="chevronRight" color="tertiary" size="sm" />
              }
              onClick={() => setCollectionOpen(true)}
            />
          </List>
        </View>
      </BottomSheet>
      <BottomSheet
        isOpen={isCollectionOpen}
        onOpenChange={setCollectionOpen}
        label="Add to collection"
        height="hug">
        <View style={styles.sample.list}>
          <StepTitle
            title="Add to collection"
            onBack={() => setCollectionOpen(false)}
            backLabel="Share"
          />
          <List hasDividers edge="flush">
            {collections.map(entry => (
              <ListItem
                key={entry.id}
                label={entry.name}
                description={`${entry.count} items`}
                startContent={<Icon icon="grid" color="secondary" />}
                endContent={
                  chosen.includes(entry.id) ? (
                    <Icon icon="check" color="accent" />
                  ) : undefined
                }
                isSelected={chosen.includes(entry.id)}
                onClick={() => toggle(entry.id)}
              />
            ))}
            <ListItem
              label="New collection"
              startContent={<Icon icon="plus" color="accent" />}
              onClick={() => setCreating(true)}
            />
          </List>
          <Button
            label={strings.done}
            width="fill"
            onClick={() => setCollectionOpen(false)}
          />
        </View>
      </BottomSheet>
      {/* Back, the escape gesture, a swipe or a scrim tap with a name typed is an attempt: the sample asks first. */}
      <BottomSheet
        isOpen={isCreating}
        onOpenChange={open => (open ? setCreating(true) : discard())}
        label="New collection"
        height="hug"
        purpose="form"
        onDismissAttempt={() =>
          name.trim() ? setAskingDiscard(true) : discard()
        }>
        <View style={styles.sample.list}>
          <Heading level={3}>New collection</Heading>
          <TextInput
            label="Name"
            placeholder="Weekend hikes"
            value={name}
            onChange={setName}
          />
          <HStack gap={2} hAlign="between">
            <Button
              label={strings.cancel}
              variant="secondary"
              onClick={() => (name.trim() ? setAskingDiscard(true) : discard())}
            />
            <Button label="Create" onClick={create} />
          </HStack>
        </View>
      </BottomSheet>
      <AlertDialog
        isOpen={isAskingDiscard}
        onOpenChange={setAskingDiscard}
        title="Discard this collection?"
        actions={[{label: 'Discard', variant: 'destructive', onClick: discard}]}
        cancelLabel="Keep Editing"
      />
    </View>
  );
}

/** A sub-menu's title row: Back (naming where it returns) above its heading. */
function StepTitle({
  title,
  onBack,
  backLabel,
}: {
  title: string;
  onBack?: () => void;
  backLabel?: string;
}): React.JSX.Element {
  const styles = useBottomSheetStyles();
  return (
    <View style={styles.sample.panelTitle}>
      {onBack ? (
        <Button
          label={backLabel ?? ''}
          icon="chevronLeft"
          variant="ghost"
          size="sm"
          onClick={onBack}
        />
      ) : null}
      <Heading level={2}>{title}</Heading>
    </View>
  );
}

type BookingStep = 'time' | 'details' | 'review';
const TIMES = ['6:00', '6:30', '7:00', '7:30', '8:00'];

/**
 * The multi-step flow (core's Multi-step flow: one sheet at a time, each step replaces the last):
 * one value names the open step, so Continue and Back close one sheet and open the next in the same update and the
 * sheets run the replace handoff (internal/stack). Each step draws Close; Done on the last step ends the flow.
 */
export function StepFlowSample({
  initial,
}: {
  initial: BookingStep | null;
}): React.JSX.Element {
  const styles = useBottomSheetStyles();
  const strings = useStrings();
  const [step, setStep] = React.useState<BookingStep | null>(initial);
  const stepProps = (own: BookingStep) => ({
    isOpen: step === own,
    onOpenChange: (isOpen: boolean) => {
      if (!isOpen) {
        setStep(current => (current === own ? null : current));
      }
    },
  });
  const [guests, setGuests] = React.useState('2');
  const [time, setTime] = React.useState('7:00');
  const [name, setName] = React.useState('Robin');
  const [note, setNote] = React.useState('');
  return (
    <View style={styles.sample.column}>
      <Button
        label="Book a table"
        icon="calendar"
        variant="secondary"
        onClick={() => setStep('time')}
      />
      <BottomSheet {...stepProps('time')} label="Choose a time" height="tall">
        <StepBody
          step={1}
          of={3}
          title="Choose a time"
          action={
            <Button
              label="Continue"
              width="fill"
              onClick={() => setStep('details')}
            />
          }>
          <SegmentedControl label="Guests" value={guests} onChange={setGuests}>
            {['1', '2', '3', '4', '5+'].map(value => (
              <SegmentedControlItem key={value} label={value} value={value} />
            ))}
          </SegmentedControl>
          <RadioList label="Tonight" value={time} onChange={setTime}>
            {TIMES.map(value => (
              <RadioListItem key={value} label={`${value} PM`} value={value} />
            ))}
          </RadioList>
        </StepBody>
      </BottomSheet>
      <BottomSheet {...stepProps('details')} label="Your details" height="tall">
        <StepBody
          step={2}
          of={3}
          title="Your details"
          onBack={() => setStep('time')}
          backLabel={strings.back}
          action={
            <Button
              label="Continue"
              width="fill"
              onClick={() => setStep('review')}
            />
          }>
          <TextInput label="Name" value={name} onChange={setName} />
          <TextInput
            label="Note for the restaurant"
            placeholder="Window seat, high chair…"
            value={note}
            onChange={setNote}
            isOptional
          />
        </StepBody>
      </BottomSheet>
      <BottomSheet {...stepProps('review')} label="Review" height="tall">
        <StepBody
          step={3}
          of={3}
          title="Review"
          onBack={() => setStep('details')}
          backLabel={strings.back}
          action={
            <Button
              label={strings.done}
              width="fill"
              onClick={() => setStep(null)}
            />
          }>
          <List hasDividers edge="flush">
            <ListItem
              label="Guests"
              endContent={<Text color="secondary">{guests}</Text>}
            />
            <ListItem
              label="Time"
              endContent={
                <Text color="secondary">{`Tonight, ${time} PM`}</Text>
              }
            />
            <ListItem
              label="Name"
              endContent={<Text color="secondary">{name}</Text>}
            />
          </List>
        </StepBody>
      </BottomSheet>
    </View>
  );
}

/** One step's layout: Back and the step count in a row, the title, the step's fields, then its action. */
function StepBody({
  step,
  of,
  title,
  onBack,
  backLabel,
  action,
  children,
}: {
  step: number;
  of: number;
  title: string;
  onBack?: () => void;
  backLabel?: string;
  action: React.ReactNode;
  children: React.ReactNode;
}): React.JSX.Element {
  const styles = useBottomSheetStyles();
  const strings = useStrings();
  return (
    <View style={styles.sample.step}>
      <HStack gap={2} hAlign="between" vAlign="center">
        {onBack ? (
          <Button
            label={backLabel ?? strings.back}
            icon="chevronLeft"
            variant="ghost"
            size="sm"
            onClick={onBack}
          />
        ) : (
          <View />
        )}
        <Text type="supporting" color="secondary">
          {formatMessage(strings.positionOf, {
            index: formatNumber(strings, step),
            count: formatNumber(strings, of),
          })}
        </Text>
      </HStack>
      <Heading level={2}>{title}</Heading>
      {children}
      <View style={styles.sample.action}>{action}</View>
    </View>
  );
}

/** Drill-in: list, order, edit; each opens over the last, which recedes and stays mounted (the deep-link example). */
export function StackSample({
  initial,
}: {
  initial: {list: boolean; order: boolean; edit: boolean};
}): React.JSX.Element {
  const styles = useBottomSheetStyles();
  const [isListOpen, setListOpen] = React.useState(initial.list);
  const [isOrderOpen, setOrderOpen] = React.useState(initial.order);
  const [isEditing, setEditing] = React.useState(initial.edit);
  const closeAll = () => {
    setListOpen(false);
    setOrderOpen(false);
    setEditing(false);
  };
  return (
    <View style={styles.sample.column}>
      <Button
        label="Orders"
        variant="secondary"
        onClick={() => setListOpen(true)}
      />
      <BottomSheet
        isOpen={isListOpen}
        onOpenChange={setListOpen}
        label="Orders"
        height="tall">
        <List hasDividers edge="flush">
          <ListItem
            label="Order 1042"
            description="2 items · Shipped"
            onClick={() => setOrderOpen(true)}
            endContent={<Icon icon="chevronRight" color="tertiary" size="sm" />}
          />
          <ListItem
            label="Order 1038"
            description="1 item · Delivered"
            endContent={<Icon icon="chevronRight" color="tertiary" size="sm" />}
          />
        </List>
      </BottomSheet>
      <BottomSheet
        isOpen={isOrderOpen}
        onOpenChange={setOrderOpen}
        label="Order 1042"
        height="capped">
        <View style={styles.sample.list}>
          <SampleIntro title="Order 1042" body="2 items · Shipped" />
          <Button
            label="Edit"
            variant="secondary"
            onClick={() => setEditing(true)}
          />
          <Button label="Close all" variant="ghost" onClick={closeAll} />
        </View>
      </BottomSheet>
      <BottomSheet
        isOpen={isEditing}
        onOpenChange={setEditing}
        label="Edit order"
        height="hug">
        <View style={styles.sample.list}>
          <SampleIntro
            title="Edit order"
            body="Change the delivery address or the items."
          />
          <Button label="Save" onClick={() => setEditing(false)} />
        </View>
      </BottomSheet>
    </View>
  );
}

function PlaceRow({
  name,
  initiallyOpen,
}: {
  name: string;
  initiallyOpen: boolean;
}): React.JSX.Element {
  const [isOpen, setOpen] = React.useState(initiallyOpen);
  return (
    <>
      <Button label={name} variant="ghost" onClick={() => setOpen(true)} />
      <BottomSheet
        isOpen={isOpen}
        onOpenChange={setOpen}
        label={name}
        height="hug">
        <SampleIntro title={name} body="Opening hours and directions." />
      </BottomSheet>
    </>
  );
}

/** A detail sheet rendered inside the list sheet's content: it stacks above it and leaves with it. */
export function NestedSample({
  props,
  isListOpen,
  setListOpen,
}: {
  props: Partial<BottomSheetProps>;
  isListOpen: boolean;
  setListOpen: (open: boolean) => void;
}): React.JSX.Element {
  const styles = useBottomSheetStyles();
  return (
    <View style={styles.sample.column}>
      <Button
        label="Places"
        variant="secondary"
        onClick={() => setListOpen(true)}
      />
      <BottomSheet
        {...props}
        isOpen={isListOpen}
        onOpenChange={setListOpen}
        label="Places">
        <PlaceRow name="Harbor Café" initiallyOpen={false} />
        <PlaceRow name="North Library" initiallyOpen={false} />
        <SheetExit purpose={props.purpose} onClose={() => setListOpen(false)} />
      </BottomSheet>
    </View>
  );
}

/** The pinned header example's search field: focusing it (any way) raises the sheet to its full stop. */
export function SearchHeader({
  onFocus,
  onDone,
}: {
  onFocus: () => void;
  onDone: () => void;
}): React.JSX.Element {
  const strings = useStrings();
  const [query, setQuery] = React.useState('');
  // A header owns the sheet's toolbar (no Close is drawn beside the grabber), so it carries the way out: Done.
  return (
    <HStack gap={2} vAlign="center">
      <View style={{flex: 1}}>
        <TextInput
          label="Search places"
          isLabelHidden
          placeholder="Search places"
          startIcon="search"
          value={query}
          onChange={setQuery}
          onFocus={onFocus}
        />
      </View>
      <Button label={strings.done} variant="ghost" onClick={onDone} />
    </HStack>
  );
}

/**
 * The dismiss-attempt example: a form sheet whose swipe past the line or scrim tap asks whether to discard the draft
 * (in the sheet here; an app would use an action sheet: Discard / Keep editing, rules R16 and R21).
 */
export function DiscardSample({
  props,
  isOpen,
  setOpen,
}: {
  props: Partial<BottomSheetProps>;
  isOpen: boolean;
  setOpen: (open: boolean) => void;
}): React.JSX.Element {
  const styles = useBottomSheetStyles();
  const strings = useStrings();
  const [isAsking, setAsking] = React.useState(false);
  const [note, setNote] = React.useState('Draft reply');
  const close = (open: boolean) => {
    setAsking(false);
    setOpen(open);
  };
  return (
    <View style={styles.sample.column}>
      <Button
        label="Open reply"
        variant="secondary"
        onClick={() => setOpen(true)}
      />
      <BottomSheet
        purpose="form"
        {...props}
        label={props.label ?? 'Reply'}
        isOpen={isOpen}
        onOpenChange={close}
        onDismissAttempt={() => setAsking(true)}>
        <View style={styles.sample.list}>
          <TextInput label="Reply" value={note} onChange={setNote} />
          {/* Cancel asks too: it would throw the draft away, like the swipe and the scrim tap. */}
          <HStack gap={2} hAlign="end">
            <Button
              label={strings.cancel}
              variant="secondary"
              onClick={() => (note.trim() ? setAsking(true) : close(false))}
            />
            <Button label="Send" onClick={() => close(false)} />
          </HStack>
        </View>
      </BottomSheet>
      <AlertDialog
        isOpen={isAsking}
        onOpenChange={setAsking}
        title="Discard this reply?"
        actions={[
          {
            label: 'Discard Reply',
            variant: 'destructive',
            onClick: () => close(false),
          },
        ]}
        cancelLabel="Keep Editing"
      />
    </View>
  );
}
