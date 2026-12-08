// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file BottomSheet.stories.tsx
 * @input BottomSheet, content primitives, and controlled story state
 * @output BottomSheet examples, including a discard confirmation, plus
 *   keyboard delegation, nested-layer Escape, and exit-focus browser fixtures
 * @position Storybook coverage for BottomSheet presentation and interaction
 */

import type {Meta, StoryObj} from '@storybook/react';
import * as stylex from '@stylexjs/stylex';
import {expect, waitFor, within} from 'storybook/test';
import {useState, type ComponentProps} from 'react';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {useAnnounce} from '@astryxdesign/core/hooks';
import {ScrollableArea} from '@astryxdesign/core/ScrollableArea';
import {Button} from '@astryxdesign/core/Button';
import {Divider} from '@astryxdesign/core/Divider';
import {Heading} from '@astryxdesign/core/Heading';
import {Section} from '@astryxdesign/core/Section';
import {HStack, VStack} from '@astryxdesign/core/Stack';
import {Text} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {TextArea} from '@astryxdesign/core/TextArea';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {CheckboxList, CheckboxListItem} from '@astryxdesign/core/CheckboxList';
import {Popover} from '@astryxdesign/core/Popover';

const meta: Meta<typeof BottomSheet> = {
  title: 'Core/BottomSheet',
  component: BottomSheet,
  tags: ['autodocs'],
  parameters: {
    layout: 'fullscreen',
    // Render each story in its own iframe in the Docs page. BottomSheet is a
    // viewport-anchored overlay (position:fixed, dvh heights, detents from
    // visualViewport); an iframe gives it a real mini-viewport, so both the
    // modal (top-layer) and non-modal sheets render contained and with correct
    // physics — instead of a modal escaping to cover the whole Docs page while
    // a non-modal gets trapped/janky in the preview card.
    docs: {
      story: {inline: false, height: '560px'},
    },
  },
  decorators: [
    Story => (
      <div style={{minHeight: 480, padding: 32}}>
        <Story />
      </div>
    ),
  ],
};

export default meta;
type Story = StoryObj<typeof BottomSheet>;
type StandaloneBottomSheetStoryProps = Extract<
  ComponentProps<typeof BottomSheet>,
  {sheetId?: never}
>;

/** Keep this sheet open so the accessibility audit inspects its scroll body. */
export const TextOnly: Story = {
  args: {
    isOpen: true,
    label: 'Reading details',
    height: 'capped',
    children: (
      <Section>
        <VStack gap={4}>
          <Heading level={2}>Reading details</Heading>
          {Array.from({length: 16}, (_, index) => (
            <Text key={index}>
              Paragraph {index + 1}. This sheet contains plain text. Use Tab to
              reach the scrolling area, then Arrow Down or Page Down to read the
              remaining content. Escape closes the sheet.
            </Text>
          ))}
        </VStack>
      </Section>
    ),
  },
  render: args => {
    const standaloneArgs = args as StandaloneBottomSheetStoryProps;
    const [isOpen, setIsOpen] = useState(true);
    return (
      <BottomSheet
        padding={0}
        {...standaloneArgs}
        isOpen={isOpen}
        onOpenChange={setIsOpen}
      />
    );
  },
  play: async ({canvasElement}) => {
    const body = within(canvasElement).getByRole('group', {
      name: 'Reading details',
    });
    await waitFor(() => {
      expect(body).toHaveAttribute('data-scrollable-block', 'true');
      expect(body).toHaveAttribute('tabindex', '0');
    });
  },
};

export const TextOnlyFitting: Story = {
  ...TextOnly,
  args: {
    ...TextOnly.args,
    label: 'Short details',
    children: (
      <Section>
        <Text>This content fits without a separate keyboard scroll stop.</Text>
      </Section>
    ),
  },
  play: async ({canvasElement}) => {
    const body = within(canvasElement).getByRole('group', {
      name: 'Short details',
    });
    await waitFor(() => {
      expect(body).not.toHaveAttribute('data-scrollable-block');
      expect(body).not.toHaveAttribute('tabindex');
    });
  },
};

/**
 * Content placed directly in a sheet. The sheet pads it like Dialog, by
 * default or at the `padding` step given here, and a full-bleed Divider
 * reaches the sheet's edges because the content box publishes its inset.
 * `padding={0}` removes the padding; the content still starts below the grab
 * bar's band.
 */
export const ContainerPadding: Story = {
  args: {
    isOpen: true,
    label: 'Order summary',
    height: 'hug',
    padding: 4,
    children: (
      <VStack gap={4}>
        <Heading level={2}>Order summary</Heading>
        <Text>
          This content has no wrapper of its own. The sheet supplies the inset,
          exactly as Dialog does.
        </Text>
        <Divider isFullBleed />
        <Text color="secondary">
          The divider above escapes the inset and spans the sheet.
        </Text>
      </VStack>
    ),
  },
  render: args => {
    const standaloneArgs = args as StandaloneBottomSheetStoryProps;
    const [isOpen, setIsOpen] = useState(true);
    return (
      <BottomSheet
        {...standaloneArgs}
        isOpen={isOpen}
        onOpenChange={setIsOpen}
      />
    );
  },
};

interface CommentFormValues {
  title: string;
  author: string;
  email: string;
  team: string;
  project: string;
  relatedTask: string;
  summary: string;
  context: string;
  changes: string;
  followUp: string;
  comment: string;
}

function MobileKeyboardCommentForm({onPost}: {onPost: () => void}) {
  const [values, setValues] = useState<CommentFormValues>({
    title: '',
    author: '',
    email: '',
    team: '',
    project: '',
    relatedTask: '',
    summary: '',
    context: '',
    changes: '',
    followUp: '',
    comment: '',
  });
  const update =
    (field: keyof CommentFormValues) =>
    (value: string): void =>
      setValues(current => ({...current, [field]: value}));

  return (
    <VStack gap={4}>
      <Heading level={3}>Add a comment</Heading>
      <Text type="supporting" color="secondary">
        Keep the Tall sheet fully expanded, then focus fields near the
        beginning, middle, and end. The outer sheet remains stationary while its
        body scrolls each control above the mobile keyboard. Drag it down to the
        half-height stop and the accommodation stops — only a fully expanded
        Tall sheet provides it — then drag back up and it resumes.
      </Text>
      <Text type="supporting" color="secondary">
        Move the sheet with its handle or close it with Post comment to verify
        that sheet travel and closing dismiss the keyboard.
      </Text>
      <Divider />
      <TextInput
        label="Title"
        value={values.title}
        onChange={update('title')}
      />
      <TextInput
        label="Author"
        value={values.author}
        onChange={update('author')}
      />
      <TextInput
        label="Email"
        type="email"
        value={values.email}
        onChange={update('email')}
      />
      <TextInput label="Team" value={values.team} onChange={update('team')} />
      <TextInput
        label="Project"
        value={values.project}
        onChange={update('project')}
      />
      <TextInput
        label="Related task"
        value={values.relatedTask}
        onChange={update('relatedTask')}
      />
      <TextArea
        label="Summary"
        rows={4}
        value={values.summary}
        onChange={update('summary')}
      />
      <TextArea
        label="Context"
        rows={6}
        value={values.context}
        onChange={update('context')}
      />
      <TextArea
        label="What changed?"
        rows={4}
        value={values.changes}
        onChange={update('changes')}
      />
      <TextArea
        label="Suggested follow-up"
        rows={4}
        value={values.followUp}
        onChange={update('followUp')}
      />
      <TextArea
        label="Comment"
        rows={8}
        value={values.comment}
        onChange={update('comment')}
      />
      <Button label="Post comment" onClick={onPost} />
    </VStack>
  );
}

export const Showcase: Story = {
  render: () => {
    const [isOpen, setIsOpen] = useState(false);
    const [inStock, setInStock] = useState(false);
    const [onSale, setOnSale] = useState(false);
    const [freeShipping, setFreeShipping] = useState(false);
    return (
      <>
        <Button label="Open sheet" onClick={() => setIsOpen(true)} />
        <BottomSheet isOpen={isOpen} onOpenChange={setIsOpen} label="Filters">
          <Section padding={4}>
            <VStack gap={4}>
              <Heading level={3}>Filters</Heading>
              <Divider />
              <CheckboxList label="Filters" isLabelHidden>
                <CheckboxListItem
                  label="In stock"
                  isChecked={inStock}
                  onCheck={setInStock}
                />
                <CheckboxListItem
                  label="On sale"
                  isChecked={onSale}
                  onCheck={setOnSale}
                />
                <CheckboxListItem
                  label="Free shipping"
                  isChecked={freeShipping}
                  onCheck={setFreeShipping}
                />
              </CheckboxList>
              <Button label="Apply" onClick={() => setIsOpen(false)} />
            </VStack>
          </Section>
        </BottomSheet>
      </>
    );
  },
};

/**
 * Done announces and closes in one tap. Rendered inside the sheet, so
 * `useAnnounce` follows the sheet's dialog; while the sheet fades out over
 * the Dialog it still covers it, so the words wait and reach the Dialog's
 * own live region at the sheet's real close (spec:AST-086 FR14).
 */
function SaveAndDone({onDone}: {onDone: () => void}) {
  const announce = useAnnounce();
  return (
    <Button
      label="Done"
      onClick={() => {
        announce('Saved');
        onDone();
      }}
    />
  );
}

export const SheetOverDialog: Story = {
  name: 'Sheet over a Dialog',
  render: () => {
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [isSheetOpen, setIsSheetOpen] = useState(false);
    return (
      <>
        <Button label="Open dialog" onClick={() => setIsDialogOpen(true)} />
        <Dialog
          isOpen={isDialogOpen}
          onOpenChange={setIsDialogOpen}
          aria-label="Edit item">
          <Section padding={4}>
            <VStack gap={4}>
              <DialogHeader title="Edit item" onOpenChange={setIsDialogOpen} />
              <Button label="Open sheet" onClick={() => setIsSheetOpen(true)} />
              <BottomSheet
                isOpen={isSheetOpen}
                onOpenChange={setIsSheetOpen}
                label="Options">
                <Section padding={4}>
                  <VStack gap={4}>
                    <Heading level={3}>Options</Heading>
                    <CheckboxInput label="Notify me" value={false} />
                    <SaveAndDone onDone={() => setIsSheetOpen(false)} />
                  </VStack>
                </Section>
              </BottomSheet>
            </VStack>
          </Section>
        </Dialog>
      </>
    );
  },
};

export const FormPurpose: Story = {
  name: 'Form purpose',
  render: () => {
    const [isOpen, setIsOpen] = useState(false);
    return (
      <>
        <Button label="Edit profile" onClick={() => setIsOpen(true)} />
        <BottomSheet
          isOpen={isOpen}
          onOpenChange={setIsOpen}
          purpose="form"
          label="Edit profile"
          height="hug">
          <Section padding={4}>
            <VStack gap={4}>
              <Heading level={3}>Edit profile</Heading>
              <Text type="supporting" color="secondary">
                Swiping down or clicking the scrim keeps this form open. Escape
                and the explicit actions can still close it.
              </Text>
              <Button label="Save changes" onClick={() => setIsOpen(false)} />
            </VStack>
          </Section>
        </BottomSheet>
      </>
    );
  },
};

/** The confirmation a note sheet asks with before it discards a changed note. */
function DiscardNoteConfirmation({
  onConfirm,
  onDismiss,
}: {
  onConfirm: () => void;
  onDismiss: () => void;
}) {
  return (
    <VStack gap={4}>
      <Heading level={2}>Discard changes?</Heading>
      <Text as="p" color="secondary">
        Your note hasn&apos;t been saved.
      </Text>
      <Button
        label="Discard changes"
        variant="destructive"
        onClick={onConfirm}
      />
      <Button label="Keep editing" onClick={onDismiss} data-autofocus />
    </VStack>
  );
}

/**
 * A sheet that edits a draft asks before a dismissal discards it. Its
 * `renderConfirmation` returns the confirmation while the note is changed,
 * so the sheet shows it above itself and waits low, at its peek. Keep
 * editing brings it back; Discard changes lets it leave from there. With no
 * changes, the sheet just closes.
 */
export const DiscardConfirmation: Story = {
  name: 'Discard confirmation',
  render: function DiscardConfirmationRender() {
    const [isOpen, setIsOpen] = useState(false);
    const [note, setNote] = useState('');
    const close = () => {
      setIsOpen(false);
      setNote('');
    };
    return (
      <>
        <Button label="Write a note" onClick={() => setIsOpen(true)} />
        <BottomSheet
          isOpen={isOpen}
          onOpenChange={next => (next ? setIsOpen(true) : close())}
          renderConfirmation={answers =>
            note === '' ? null : <DiscardNoteConfirmation {...answers} />
          }
          label="New note"
          height="tall">
          <Section padding={4}>
            <VStack gap={4}>
              <Heading level={3}>New note</Heading>
              <TextArea label="Note" rows={4} value={note} onChange={setNote} />
              <Button label="Save" variant="primary" onClick={close} />
            </VStack>
          </Section>
        </BottomSheet>
      </>
    );
  },
};

/** The sheet layouts the snap-point discard fixture offers. */
const DISCARD_LAYOUTS = {
  'Peek and half': {height: 'tall', snapPoints: ['96px', '50%']},
  'Peek only': {height: 'tall', snapPoints: ['96px']},
  Half: {height: 'tall', snapPoints: [0.5]},
  Hug: {height: 'hug'},
} as const satisfies Record<
  string,
  Pick<ComponentProps<typeof BottomSheet>, 'snapPoints' | 'height'>
>;

/**
 * The discard confirmation on tall sheets with snap points and on a short
 * sheet, for the browser proofs of where a sheet waits: at a peek detent, a
 * quarter in view when its shortest stop is a working height, and its grab
 * handle on a sheet shorter than a 96px peek. "Use a 120px peek" in the confirmation
 * gives the sheet new snap points while it waits.
 */
export const DiscardConfirmationSnapPoints: Story = {
  name: 'Discard confirmation: snap points',
  render: function DiscardConfirmationSnapPointsRender() {
    const [layout, setLayout] =
      useState<keyof typeof DISCARD_LAYOUTS>('Peek and half');
    const [snapPoints, setSnapPoints] = useState<
      ComponentProps<typeof BottomSheet>['snapPoints'] | null
    >(null);
    const [isOpen, setIsOpen] = useState(false);
    const [note, setNote] = useState('');
    const close = () => {
      setIsOpen(false);
      setNote('');
      setSnapPoints(null);
    };
    const sheetLayout = DISCARD_LAYOUTS[layout];
    return (
      <VStack gap={4}>
        <HStack gap={2}>
          {Object.keys(DISCARD_LAYOUTS).map(name => (
            <Button
              key={name}
              label={name}
              variant={name === layout ? 'primary' : 'secondary'}
              onClick={() => setLayout(name as keyof typeof DISCARD_LAYOUTS)}
            />
          ))}
        </HStack>
        <Button label="Write a note" onClick={() => setIsOpen(true)} />
        <BottomSheet
          isOpen={isOpen}
          onOpenChange={next => (next ? setIsOpen(true) : close())}
          renderConfirmation={({onConfirm, onDismiss}) =>
            note === '' ? null : (
              <VStack gap={4}>
                <DiscardNoteConfirmation
                  onConfirm={onConfirm}
                  onDismiss={onDismiss}
                />
                {'snapPoints' in sheetLayout && (
                  <Button
                    label="Use a 120px peek"
                    onClick={() => setSnapPoints(['120px', '50%'])}
                  />
                )}
              </VStack>
            )
          }
          label="New note"
          {...sheetLayout}
          {...(snapPoints != null && {snapPoints})}>
          <Section padding={4}>
            {layout === 'Hug' ? (
              // Short enough that the sheet is under a 96px peek.
              <CheckboxInput
                label="Pinned"
                value={note !== ''}
                onChange={isPinned => setNote(isPinned ? 'Pinned' : '')}
              />
            ) : (
              <TextInput label="Note" value={note} onChange={setNote} />
            )}
          </Section>
        </BottomSheet>
      </VStack>
    );
  },
};

/**
 * Two stacked sheets: Project opens Edit note above it, and Project recedes.
 * Edit note edits a draft. A pull past its close point, Escape or a scrim
 * tap with a changed note asks first, through its `renderConfirmation`. Only
 * the top sheet waits at its peek; Project stays covered and receded beneath
 * it. Keep editing brings Edit note back; Discard changes lets it leave from
 * the peek, and Project comes back to the top. With no changes, Edit note
 * just closes.
 */
export const StackedDiscardConfirmation: Story = {
  name: 'Stacked sheets: discard confirmation',
  render: function StackedDiscardConfirmationRender() {
    const [isProjectOpen, setIsProjectOpen] = useState(false);
    const [isNoteOpen, setIsNoteOpen] = useState(false);
    const [note, setNote] = useState('');
    const closeNote = () => {
      setIsNoteOpen(false);
      setNote('');
    };
    return (
      <>
        <Button label="Open project" onClick={() => setIsProjectOpen(true)} />
        <BottomSheet
          isOpen={isProjectOpen}
          onOpenChange={setIsProjectOpen}
          label="Project"
          height="tall">
          <Section padding={4}>
            <VStack gap={4}>
              <Heading level={3}>Project</Heading>
              <Text>Notes, tasks and files for the launch.</Text>
              <Button label="Edit note" onClick={() => setIsNoteOpen(true)} />
            </VStack>
          </Section>
          <BottomSheet
            isOpen={isNoteOpen}
            onOpenChange={next => (next ? setIsNoteOpen(true) : closeNote())}
            renderConfirmation={answers =>
              note === '' ? null : <DiscardNoteConfirmation {...answers} />
            }
            label="Edit note"
            height="tall">
            <Section padding={4}>
              <VStack gap={4}>
                <Heading level={3}>Edit note</Heading>
                <TextArea
                  label="Note"
                  rows={4}
                  value={note}
                  onChange={setNote}
                />
                <Button label="Save" variant="primary" onClick={closeNote} />
              </VStack>
            </Section>
          </BottomSheet>
        </BottomSheet>
      </>
    );
  },
};

export const TallSheet: Story = {
  render: () => {
    const [isOpen, setIsOpen] = useState(false);
    return (
      <>
        <Button label="Open nearby places" onClick={() => setIsOpen(true)} />
        <BottomSheet
          isOpen={isOpen}
          onOpenChange={setIsOpen}
          label="Nearby places"
          height="tall">
          <Section padding={4}>
            <VStack gap={3}>
              <Text type="supporting" color="secondary">
                A Tall sheet fills most of the viewport and scrolls its content.
                It has no snap points, so a drag springs back; flick down to
                dismiss. Escape also dismisses.
              </Text>
              <Divider />
              {Array.from({length: 12}, (_, i) => (
                <VStack key={i} gap={1}>
                  <Text type="label">Place {i + 1}</Text>
                  <Text type="supporting" color="secondary">
                    {(0.2 + i * 0.3).toFixed(1)} mi away
                  </Text>
                </VStack>
              ))}
            </VStack>
          </Section>
        </BottomSheet>
      </>
    );
  },
};

export const SnapPoints: Story = {
  render: () => {
    const [isOpen, setIsOpen] = useState(false);
    return (
      <>
        <Button label="Open nearby places" onClick={() => setIsOpen(true)} />
        <BottomSheet
          isOpen={isOpen}
          onOpenChange={setIsOpen}
          label="Nearby places"
          height="tall"
          snapPoints={[0.5]}>
          <Section padding={4}>
            <VStack gap={3}>
              <Text type="supporting" color="secondary">
                One extra stop, at half the viewport. Drag the handle down to
                collapse the sheet, then back up — the list keeps its scroll
                position. Flick down to dismiss.
              </Text>
              <Divider />
              {Array.from({length: 12}, (_, i) => (
                <VStack key={i} gap={1}>
                  <Text type="label">Place {i + 1}</Text>
                  <Text type="supporting" color="secondary">
                    {(0.2 + i * 0.3).toFixed(1)} mi away
                  </Text>
                </VStack>
              ))}
            </VStack>
          </Section>
        </BottomSheet>
      </>
    );
  },
};

export const SnapPointsWithPeek: Story = {
  render: () => {
    const [isOpen, setIsOpen] = useState(false);
    return (
      <>
        <Button label="Open route" onClick={() => setIsOpen(true)} />
        <BottomSheet
          isOpen={isOpen}
          onOpenChange={setIsOpen}
          label="Route"
          height="tall"
          snapPoints={['96px', '50%']}>
          <Section padding={4}>
            <VStack gap={3}>
              <Heading level={3}>To Ferry Building</Heading>
              <Text type="supporting" color="secondary">
                Three stops: full, half the viewport, and a 96px peek. The half
                stop is a working surface — content laid out, scrim full. The
                peek is a glance: the sheet slides away rather than reflowing
                into a sliver, and the scrim thins.
              </Text>
              <Divider />
              {Array.from({length: 10}, (_, i) => (
                <VStack key={i} gap={1}>
                  <Text type="label">Step {i + 1}</Text>
                  <Text type="supporting" color="secondary">
                    Continue for {(0.1 + i * 0.4).toFixed(1)} mi
                  </Text>
                </VStack>
              ))}
            </VStack>
          </Section>
        </BottomSheet>
      </>
    );
  },
};

export const NoScrim: Story = {
  render: () => {
    const [isOpen, setIsOpen] = useState(false);
    const [count, setCount] = useState(0);
    return (
      <>
        {/* A scrim is the semi-transparent layer that covers and blocks the
            background. With hasScrim={false}, this page stays interactive. */}
        <VStack gap={3}>
          <Heading level={3}>Live page behind the overlay</Heading>
          <Text type="supporting" color="secondary">
            A scrim is the semi-transparent overlay that covers and blocks the
            background. This example has no scrim, so the page stays visible and
            interactive. Open the sheet, then tap the counter below.
          </Text>
          <Button label="Open sheet" onClick={() => setIsOpen(true)} />
          <Button
            label={`Background clicks: ${count}`}
            onClick={() => setCount(c => c + 1)}
          />
        </VStack>
        <BottomSheet
          isOpen={isOpen}
          onOpenChange={setIsOpen}
          label="Nearby places"
          hasScrim={false}
          height="capped">
          <Section padding={4}>
            <VStack gap={3}>
              <Heading level={3}>No scrim</Heading>
              <Text type="supporting" color="secondary">
                This is still an overlay, not inline content. The page behind
                stays live. Drag the handle to resize, flick down to dismiss, or
                press Escape while focus is here.
              </Text>
              <Divider />
              {Array.from({length: 8}, (_, i) => (
                <VStack key={i} gap={1}>
                  <Text type="label">Place {i + 1}</Text>
                  <Text type="supporting" color="secondary">
                    {(0.2 + i * 0.3).toFixed(1)} mi away
                  </Text>
                </VStack>
              ))}
            </VStack>
          </Section>
        </BottomSheet>
      </>
    );
  },
};

export const HugHeight: Story = {
  render: () => {
    const [isOpen, setIsOpen] = useState(false);
    return (
      <>
        <Button label="Share page" onClick={() => setIsOpen(true)} />
        <BottomSheet
          isOpen={isOpen}
          onOpenChange={setIsOpen}
          label="Share page"
          height="hug">
          <Section padding={4}>
            <VStack gap={4}>
              <Heading level={3}>Share page</Heading>
              <Text type="supporting" color="secondary">
                The sheet fits its content, up to 92% of the viewport.
              </Text>
              <Divider />
              <Button label="Copy link" />
              <Button label="Send in Messenger" />
              <Button label="Save for later" />
              <Button label="Done" onClick={() => setIsOpen(false)} />
            </VStack>
          </Section>
        </BottomSheet>
      </>
    );
  },
};

/**
 * A sheet whose height the caller sets. It keeps a 48 px surface below the
 * screen, so a pull past the top stretches it at most that far.
 */
export const CallerHeight: Story = {
  name: 'Caller height (500 px)',
  render: () => {
    const [isOpen, setIsOpen] = useState(false);
    return (
      <>
        <Button label="Open 500 px sheet" onClick={() => setIsOpen(true)} />
        <BottomSheet
          isOpen={isOpen}
          onOpenChange={setIsOpen}
          label="Caller height"
          style={{height: 500}}>
          <Section padding={4}>
            <VStack gap={4}>
              <Heading level={3}>Caller height</Heading>
              <Text type="supporting" color="secondary">
                The caller sets this sheet's height to 500 px.
              </Text>
              <Button label="Done" onClick={() => setIsOpen(false)} />
            </VStack>
          </Section>
        </BottomSheet>
      </>
    );
  },
};

const callerHeightStyles = stylex.create({
  sheet: {height: 500},
});

export const CallerHeightXstyle: Story = {
  name: 'Caller height through xstyle (500 px)',
  render: () => {
    const [isOpen, setIsOpen] = useState(false);
    return (
      <>
        <Button
          label="Open 500 px xstyle sheet"
          onClick={() => setIsOpen(true)}
        />
        <BottomSheet
          isOpen={isOpen}
          onOpenChange={setIsOpen}
          label="Caller height through xstyle"
          xstyle={callerHeightStyles.sheet}>
          <Section padding={4}>
            <VStack gap={4}>
              <Heading level={3}>Caller height through xstyle</Heading>
              <Text type="supporting" color="secondary">
                The caller sets this sheet's height to 500 px through xstyle.
              </Text>
              <Button label="Done" onClick={() => setIsOpen(false)} />
            </VStack>
          </Section>
        </BottomSheet>
      </>
    );
  },
};

export const HugHeightWithLongContent: Story = {
  name: 'Hug height — Long content',
  render: () => {
    const [isOpen, setIsOpen] = useState(false);
    return (
      <>
        <Button label="View release notes" onClick={() => setIsOpen(true)} />
        <BottomSheet
          isOpen={isOpen}
          onOpenChange={setIsOpen}
          label="Release notes"
          height="hug">
          <Section padding={4}>
            <VStack gap={4}>
              <Heading level={3}>Release notes</Heading>
              <Text type="supporting" color="secondary">
                The sheet hugs its content until it reaches 92% of the viewport,
                then the content scrolls within the sheet. Drag it to a snap
                point and the scrolling area resizes to the height you can
                actually see — except at the shortest peek, which slides below
                the viewport at full height rather than reflowing to a sliver.
              </Text>
              <Divider />
              {Array.from({length: 12}, (_, i) => (
                <VStack key={i} gap={1}>
                  <Text type="label">Update {i + 1}</Text>
                  <Text type="supporting" color="secondary">
                    A summary of the improvements, fixes, and other changes in
                    this update.
                  </Text>
                </VStack>
              ))}
              <Button label="Done" onClick={() => setIsOpen(false)} />
            </VStack>
          </Section>
        </BottomSheet>
      </>
    );
  },
};

export const CappedHeightWithLongContent: Story = {
  name: 'Capped height — Long content',
  render: () => {
    const [isOpen, setIsOpen] = useState(false);
    return (
      <>
        <Button label="View saved places" onClick={() => setIsOpen(true)} />
        <BottomSheet
          isOpen={isOpen}
          onOpenChange={setIsOpen}
          label="Saved places"
          height="capped">
          <Section padding={4}>
            <VStack gap={4}>
              <Heading level={3}>Saved places</Heading>
              <Text type="supporting" color="secondary">
                The sheet opens at a capped height while the long list scrolls
                within it.
              </Text>
              <Divider />
              {Array.from({length: 12}, (_, i) => (
                <VStack key={i} gap={1}>
                  <Text type="label">Saved place {i + 1}</Text>
                  <Text type="supporting" color="secondary">
                    Notes and details about this saved place.
                  </Text>
                </VStack>
              ))}
              <Button label="Done" onClick={() => setIsOpen(false)} />
            </VStack>
          </Section>
        </BottomSheet>
      </>
    );
  },
};

export const MobileKeyboard: Story = {
  name: 'Mobile keyboard',
  render: () => {
    const [isOpen, setIsOpen] = useState(false);
    return (
      <>
        <Button label="Add a comment" onClick={() => setIsOpen(true)} />
        <BottomSheet
          isOpen={isOpen}
          onOpenChange={setIsOpen}
          label="Add a comment"
          height="tall"
          snapPoints={[0.5]}>
          <Section padding={4}>
            <MobileKeyboardCommentForm onPost={() => setIsOpen(false)} />
          </Section>
        </BottomSheet>
      </>
    );
  },
};

const keyboardFixtureStyles = stylex.create({
  nestedViewport: {overflow: 'auto', height: 100},
  nestedContent: {height: 200},
});

/** Native content variants deliberately exercise the hook's delegation boundary. */
export const KeyboardDelegation: Story = {
  render: () => {
    const [variant, setVariant] = useState('button');
    const [isOpen, setIsOpen] = useState(true);
    const [hasScrim, setHasScrim] = useState(false);
    const action = <Button label="First action" onClick={() => {}} />;
    let first;
    switch (variant) {
      case 'text':
        first = <Text>Read the details below.</Text>;
        break;
      case 'link':
        first = <Button label="First link" href="#reading-end" />;
        break;
      case 'input':
        first = <TextInput label="First input" value="" onChange={() => {}} />;
        break;
      case 'nested':
        first = (
          <ScrollableArea label="Nested reading" height={100}>
            {action}
            <div {...stylex.props(keyboardFixtureStyles.nestedContent)}>
              Nested content
            </div>
          </ScrollableArea>
        );
        break;
      case 'native-scroll':
        first = (
          <div {...stylex.props(keyboardFixtureStyles.nestedViewport)}>
            {action}
            <div {...stylex.props(keyboardFixtureStyles.nestedContent)}>
              Nested content
            </div>
          </div>
        );
        break;
      case 'disabled':
        first = <Button label="First action" isDisabled />;
        break;
      case 'button':
        first = action;
        break;
      default:
        first = <div role={variant}>{action}</div>;
    }
    return (
      <>
        <label>
          Content case
          <select
            value={variant}
            onChange={event => setVariant(event.target.value)}>
            {[
              'button',
              'link',
              'text',
              'input',
              'disabled',
              'nested',
              'native-scroll',
              'radiogroup',
              'slider',
              'combobox',
              'listbox',
              'menu',
              'grid',
              'tree',
              'tablist',
              'toolbar',
            ].map(value => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
        </label>
        <Button label="Before sheet" onClick={() => setIsOpen(true)} />
        <Button
          label="Toggle modal"
          onClick={() => setHasScrim(value => !value)}
        />
        <BottomSheet
          key={hasScrim ? 'modal' : 'nonmodal'}
          label="Keyboard reading"
          isOpen={isOpen}
          onOpenChange={setIsOpen}
          hasScrim={hasScrim}
          height="capped">
          <Section>
            <VStack gap={4}>
              <Heading level={2}>Keyboard reading</Heading>
              {first}
              {Array.from({length: 24}, (_, index) => (
                <Text key={index}>
                  Paragraph {index + 1}. Use Arrow or Page keys to read the full
                  content. The sheet keeps native scrolling after keyboard
                  entry.
                </Text>
              ))}
              {variant !== 'text' && variant !== 'disabled' && (
                <Button label="Last action" onClick={() => {}} />
              )}
              <Text id="reading-end">End of reading</Text>
            </VStack>
          </Section>
        </BottomSheet>
        <Button label="After sheet" onClick={() => {}} />
      </>
    );
  },
};

/** Escape closes only the top-most layer: a Popover opened inside the sheet first. */
export const NestedPopover: Story = {
  render: () => {
    const [isOpen, setIsOpen] = useState(false);
    const [hasScrim, setHasScrim] = useState(false);
    const [purpose, setPurpose] = useState<'info' | 'form' | 'required'>(
      'info',
    );
    return (
      <>
        <label>
          Sheet purpose
          <select
            value={purpose}
            onChange={event =>
              setPurpose(event.target.value as 'info' | 'form' | 'required')
            }>
            {['info', 'form', 'required'].map(value => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
        </label>
        <CheckboxInput
          label="Show scrim"
          value={hasScrim}
          onChange={setHasScrim}
        />
        <Button label="Open sheet" onClick={() => setIsOpen(true)} />
        <BottomSheet
          label="Reference"
          isOpen={isOpen}
          onOpenChange={setIsOpen}
          hasScrim={hasScrim}
          purpose={purpose}
          height="tall"
          snapPoints={['96px', '50%']}
          padding={6}>
          <Popover
            label="Details"
            hasAutoFocus={false}
            content={<p>Nested information</p>}>
            <Button label="About" />
          </Popover>
          <Button label="Close sheet" onClick={() => setIsOpen(false)} />
        </BottomSheet>
      </>
    );
  },
};

/**
 * A no-scrim sheet with a `data-autofocus` field: the field is focused when
 * the sheet opens, in every browser.
 */
export const NoScrimAutofocus: Story = {
  name: 'No scrim with a data-autofocus field',
  render: () => {
    const [isOpen, setIsOpen] = useState(false);
    const [value, setValue] = useState('');
    return (
      <>
        <Button label="Open sheet" onClick={() => setIsOpen(true)} />
        <BottomSheet
          isOpen={isOpen}
          onOpenChange={setIsOpen}
          label="Filter places"
          hasScrim={false}
          height="hug">
          <Section padding={4}>
            <VStack gap={3}>
              <TextInput
                label="Search"
                value={value}
                onChange={setValue}
                hasAutoFocus
              />
              <Button label="Done" onClick={() => setIsOpen(false)} />
            </VStack>
          </Section>
        </BottomSheet>
      </>
    );
  },
};

/**
 * A modal sheet with a `data-autofocus` field (a TextInput with hasAutoFocus):
 * the field is focused when the sheet opens, in every browser.
 */
export const ModalAutofocus: Story = {
  name: 'Modal with a data-autofocus field',
  render: () => {
    const [isOpen, setIsOpen] = useState(false);
    const [value, setValue] = useState('');
    return (
      <>
        <Button label="Open sheet" onClick={() => setIsOpen(true)} />
        <BottomSheet
          isOpen={isOpen}
          onOpenChange={setIsOpen}
          label="Edit note"
          height="hug">
          <Section padding={4}>
            <VStack gap={3}>
              <TextInput
                label="Note"
                value={value}
                onChange={setValue}
                hasAutoFocus
              />
              <Button label="Done" onClick={() => setIsOpen(false)} />
            </VStack>
          </Section>
        </BottomSheet>
      </>
    );
  },
};

type ExitFocusChange = 'remove' | 'disable';

function ExitFocusChangeFixture({change}: {change: ExitFocusChange}) {
  const [isOpen, setIsOpen] = useState(false);
  const [isDoneChanged, setIsDoneChanged] = useState(false);
  const open = () => {
    setIsDoneChanged(false);
    setIsOpen(true);
  };
  const close = () => {
    setIsOpen(false);
    // The control changes after the close starts, during the exit motion.
    window.setTimeout(() => setIsDoneChanged(true), 100);
  };
  return (
    <>
      <Button label="Open sheet" onClick={open} />
      <BottomSheet isOpen={isOpen} onOpenChange={setIsOpen} label="Exit focus">
        <Section>
          {change === 'remove' && isDoneChanged ? null : (
            <Button
              label="Done"
              onClick={close}
              isDisabled={change === 'disable' && isDoneChanged}
            />
          )}
        </Section>
      </BottomSheet>
    </>
  );
}

/**
 * Browser fixture: Done closes the sheet, and 100 ms into the exit the Done
 * control is removed. The sheet goes inert and hidden as focus leaves it.
 */
export const ExitFocusControlRemoved: Story = {
  tags: ['!autodocs'],
  render: () => <ExitFocusChangeFixture change="remove" />,
};

/**
 * Browser fixture: Done closes the sheet, and 100 ms into the exit the Done
 * control is disabled. Focus stays on Done and returns to "Open sheet" when
 * the sheet closes (FR9).
 */
export const ExitFocusControlDisabled: Story = {
  tags: ['!autodocs'],
  render: () => <ExitFocusChangeFixture change="disable" />,
};

/**
 * A sheet rendered only while it is open. "Done" removes the sheet while it is
 * still open; focus returns to "Edit filters" (FR20).
 */
export const RenderedWhileOpen: Story = {
  render: () => {
    const [isOpen, setIsOpen] = useState(false);
    const [hasScrim, setHasScrim] = useState(true);
    return (
      <VStack gap={2}>
        <CheckboxInput
          label="Modal (scrim)"
          value={hasScrim}
          onChange={setHasScrim}
        />
        <Button label="Edit filters" onClick={() => setIsOpen(true)} />
        {isOpen && (
          <BottomSheet
            isOpen
            onOpenChange={setIsOpen}
            hasScrim={hasScrim}
            label="Filters">
            <VStack gap={2}>
              <Text>Removing this sheet while it is open returns focus.</Text>
              <Button label="Done" onClick={() => setIsOpen(false)} />
            </VStack>
          </BottomSheet>
        )}
      </VStack>
    );
  },
};

/**
 * Browser fixture: a no-scrim sheet whose content renders only while it is
 * open. "Done" closes the sheet and its content leaves in the same commit;
 * focus returns to "Show filters" (FR11).
 */
export const NoScrimContentClosesWithSheet: Story = {
  name: 'No scrim with content that closes with it',
  tags: ['!autodocs'],
  render: () => {
    const [isOpen, setIsOpen] = useState(false);
    return (
      <>
        <Button label="Show filters" onClick={() => setIsOpen(true)} />
        <BottomSheet
          isOpen={isOpen}
          onOpenChange={setIsOpen}
          label="Filters"
          hasScrim={false}
          height="hug">
          {isOpen && (
            <Section padding={4}>
              <VStack gap={3}>
                <Text>Only rendered while the sheet is open.</Text>
                <Button label="Done" onClick={() => setIsOpen(false)} />
              </VStack>
            </Section>
          )}
        </BottomSheet>
      </>
    );
  },
};
