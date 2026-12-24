// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {Badge} from '../Badge/Badge';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {HStack} from '../HStack/HStack';
import {Icon} from '../Icon/Icon';
import {StatusDot} from '../StatusDot/StatusDot';
import {Text} from '../Text/Text';
import {VStack} from '../VStack/VStack';
import {Item, type ItemProps} from './Item';
import {ItemGlyph} from './itemGlyph';
import type {ItemSwipeAction} from './itemSwipe';
import type {ExampleState} from '../examples/types';
import {ITEM_CONTRACT} from './Item.contract';

const LONG_PRESS_PROPS = {
  label: 'Blue in Green',
  description: 'Miles Davis',
} as const;

/** The long-press row (moved to the Storybook): a tap and a hold each write what they did into the description. */
function longPressRender(
  props: Partial<ItemProps>,
  state: ExampleState<ItemProps>,
): React.ReactElement {
  const [last, setLast] = state.useValue('description', 'Miles Davis');
  return (
    <Item
      {...props}
      label={props.label ?? 'Blue in Green'}
      description={last ?? 'Miles Davis'}
      onClick={() => setLast('Tapped: plays the track')}
      onLongPress={() => setLast('Held: opens the track menu')}
    />
  );
}

/** The status-on-the-first-line row (moved to the Storybook): a glyph, then a StatusDot beside a chevron. */
function StatusMarkRow(props: Partial<ItemProps>): React.JSX.Element {
  return (
    <Item
      {...props}
      label={props.label ?? 'AlertDialog'}
      startContent={<ItemGlyph monogram="AD" />}
      endContent={
        <HStack gap={2} vAlign="center">
          <StatusDot variant="warning" label="Partial" />
          <Icon icon="chevronRight" size="sm" color="tertiary" />
        </HStack>
      }
    />
  );
}

const LONG_LABEL =
  'Deployment to the production region is waiting for an approval from the on-call owner and two reviewers';
const MANY_ROWS = Array.from(
  {length: 24},
  (_, index) => `Conversation ${index + 1}`,
);

export const examples = defineExamples<ItemProps>({
  name: 'Item',
  status: 'partial',
  gaps: [
    {
      kind: 'platform',
      text: 'Swipe actions are this library’s, not a platform list’s. With the platform package they run on its native swipe row (UI-thread pan, spring and slide-out driving Animated’s native driver; enclosing scroll views and iOS 26’s full-width back swipe wait for it, the screen-edge back swipe wins); without it they are drawn (responder handlers + Animated; arbitration through React Native’s responder negotiation and the gesture-ownership protocol). Simulator and emulator evidence only: the feel and the dp thresholds (core’s px numbers) are unverified on a device.',
    },
    {
      kind: 'missing',
      text: 'A resting row closes on an outside touch only under a LayerProvider (its touch feed); without one, only a touch on another swipe row, a vertical drag on the row, a tap on it or an entry closes it. A scroll that continues without a new touch (momentum) does not close it.',
    },
    {
      kind: 'missing',
      text: 'Swipe panels are hidden from assistive technology: the verbs are the row’s accessibility actions instead of core’s resting-open buttons. A row without onClick/href that has swipe actions becomes one element for them, so a control in its end content is not reached on its own.',
    },
    {
      kind: 'missing',
      text: 'Row press (useRowPressFeedback, core’s touch press model): on iOS the fill is `color.overlayPressed`, which in light mode reads lighter than UIKit’s list highlight (`systemGray4`; contrast 1.26 : 1 against 1.52 : 1 on Neutral’s surface; no token reaches it). A finger that leaves the row and comes back while still down paints again (Pressability re-activates; core keeps the gesture dead). A finger that travels past the touch slop (`space.s2`) during the onset cancels the pending highlight at its first move, so a scroll that starts slowly does not flash the row. Delay, cancel, flash and fade are test-renderer facts; their feel against a native list is unverified on a device.',
    },
    {
      kind: 'platform',
      text: 'density="table" is ahead of core 0.7.17 (core stops at compact/balanced/spacious and sets no minimum height): text at `space.s4`, at least MIN_TOUCH_TARGET tall grown with the text size (uncapped). It approximates a UITableViewCell’s metrics from tokens; it is not a native table cell, and its match to UIKit at each Dynamic Type size is unmeasured.',
    },
    {
      kind: 'platform',
      text: 'ItemGlyph (the leading monogram or icon tile) is ahead of core 0.7.17, which has no glyph preset: a `backgroundMuted` tile in `radius.inner` sized from the label line, or with `tone` one of core’s colour pairs (`background<Tone>` with `text<Tone>`/`icon<Tone>`). A monogram abbreviates, so two names can share one; it is silent for screen readers. The tile is square with `radius.inner`, not a circle.',
    },
    {
      kind: 'platform',
      text: 'A StatusDot or Badge in a slot of a centred row keeps itself on the label’s first line: the row measures its height and its text’s top once a mark mounts, and the mark shifts by a transform, so it lands there one layout pass after mount. The shift assumes the mark is centred in its slot (alone, or in a centred HStack beside a chevron).',
    },
    {
      kind: 'missing',
      text: 'No armed state past the commit point (core marks it) and no haptic feedback (none in this library yet). The swipe frame clips the row, so the focus outline is cut at the row’s edges.',
    },
  ],
  nativeAdditions: ['table density'],
  platforms: ['ios', 'android'],
  grid: ['density', 'align', 'layout'],
  examples: [
    {
      id: 'default',
      title: 'Item',
      props: {...seed<ItemProps>('Item', ITEM_CONTRACT)},
      render: props => <Item {...props} label={props.label ?? 'Item label'} />,
    },
    {
      id: 'slots',
      title: 'Start and end content',
      description:
        'An icon before the words; a badge and a timestamp after them.',
      props: {
        label: 'Release checklist',
        description: 'Updated by the release owners',
      },
      source: [
        '<VStack',
        '  gap={1}',
        '>',
        '  <Item',
        '    label="Release checklist"',
        '    description="Updated by the release owners"',
        '    startContent={<Icon icon="info" size="sm" color="secondary" />}',
        '    endContent={<Badge label="3" variant="info" />}',
        '  />',
        '  <Item',
        '    label="Build finished"',
        '    description="All checks passed"',
        '    startContent={<Icon icon="success" size="sm" color="success" />}',
        '    endContent={<Text type="supporting" color="secondary">2h ago</Text>}',
        '  />',
        '</VStack>',
      ].join('\n'),
      render: props => (
        <VStack gap={1}>
          <Item
            {...props}
            label={props.label ?? 'Release checklist'}
            startContent={<Icon icon="info" size="sm" color="secondary" />}
            endContent={<Badge label="3" variant="info" />}
          />
          <Item
            label="Build finished"
            description="All checks passed"
            startContent={<Icon icon="success" size="sm" color="success" />}
            endContent={
              <Text type="supporting" color="secondary">
                2h ago
              </Text>
            }
          />
        </VStack>
      ),
    },
    {
      id: 'pressable',
      title: 'Pressable rows',
      description:
        'With onClick the row is one button; with href, one link opened through LinkProvider. Pressing toggles the selected state here.',
      props: {
        label: 'Notifications',
        description: 'Mentions and replies',
        isSelected: false,
      },
      source: [
        '<VStack',
        '  gap={1}',
        '>',
        '  <Item',
        '    label="Notifications"',
        '    description="Mentions and replies"',
        '    isSelected={false}',
        '    onClick={() => …}',
        '  />',
        '  <Item',
        '    label="Privacy policy"',
        '    description="Opens the policy page"',
        '    href="https://example.com/privacy"',
        '    endContent={<Icon icon="chevronRight" size="sm" color="secondary" />}',
        '  />',
        '</VStack>',
      ].join('\n'),
      render: (props, state) => {
        const [isSelected, setSelected] = state.useValue('isSelected', false);
        return (
          <VStack gap={1}>
            <Item
              {...props}
              label={props.label ?? 'Notifications'}
              isSelected={isSelected ?? false}
              onClick={() => setSelected(!(isSelected ?? false))}
            />
            <Item
              label="Privacy policy"
              description="Opens the policy page"
              href="https://example.com/privacy"
              endContent={
                <Icon icon="chevronRight" size="sm" color="secondary" />
              }
            />
          </VStack>
        );
      },
    },
    {
      id: 'glyph',
      title: 'Leading glyph',
      description:
        'ItemGlyph leads a table row with a monogram or an icon tile sized from the label line.',
      props: {
        density: 'table',
        label: 'Button',
        description: 'Triggers an action',
      },
      source: [
        '<VStack',
        '  gap={0}',
        '>',
        '  <Item',
        '    density="table"',
        '    label="Button"',
        '    description="Triggers an action"',
        '    startContent={<ItemGlyph monogram="B" />}',
        '    endContent={<Icon icon="chevronRight" size="sm" color="tertiary" />}',
        '  />',
        '  <Item',
        '    density="table"',
        '    label="TopNav"',
        '    description="App-level navigation bar"',
        '    startContent={<ItemGlyph monogram="TN" />}',
        '    endContent={<Icon icon="chevronRight" size="sm" color="tertiary" />}',
        '  />',
        '  <Item',
        '    density="table"',
        '    label="About"',
        '    startContent={<ItemGlyph icon="info" />}',
        '    endContent={<Icon icon="chevronRight" size="sm" color="tertiary" />}',
        '  />',
        '</VStack>',
      ].join('\n'),
      render: props => (
        <VStack gap={0}>
          <Item
            {...props}
            label={props.label ?? 'Button'}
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
      ),
    },
    {
      id: 'swipe-actions',
      title: 'Swipe actions',
      description:
        'Past half the panel a row rests open; a long drag or a fling fires the outer action.',
      props: {swipeBehavior: 'reveal'},
      source: [
        '<VStack',
        '  gap={0}',
        '>',
        '  <Item',
        '    label="Quarterly report"',
        '    description="Ada Park"',
        '    onClick={() => …}',
        '    swipeBehavior="reveal"',
        '    swipeActions={{',
        '      leading: [',
        '        {',
        '          label: "Unread",',
        '          variant: "accent",',
        '          onActivate: () => …,',
        '        },',
        '      ],',
        '      trailing: [',
        '        {',
        '          label: "Flag",',
        '          variant: "neutral",',
        '          onActivate: () => …,',
        '        },',
        '        {',
        '          label: "Archive",',
        '          variant: "destructive",',
        '          hasRemoval: true,',
        '          onActivate: () => …,',
        '        },',
        '      ],',
        '    }}',
        '  />',
        '  <Item',
        '    label="Design review notes"',
        '    description="Sam Li"',
        '    onClick={() => …}',
        '    swipeBehavior="reveal"',
        '    swipeActions={{',
        '      leading: [',
        '        {',
        '          label: "Unread",',
        '          variant: "accent",',
        '          onActivate: () => …,',
        '        },',
        '      ],',
        '      trailing: [',
        '        {',
        '          label: "Flag",',
        '          variant: "neutral",',
        '          onActivate: () => …,',
        '        },',
        '        {',
        '          label: "Archive",',
        '          variant: "destructive",',
        '          hasRemoval: true,',
        '          onActivate: () => …,',
        '        },',
        '      ],',
        '    }}',
        '  />',
        '  <Item',
        '    label="Team offsite plan"',
        '    description="Lee Chen"',
        '    onClick={() => …}',
        '    swipeBehavior="reveal"',
        '    swipeActions={{',
        '      leading: [',
        '        {',
        '          label: "Unread",',
        '          variant: "accent",',
        '          onActivate: () => …,',
        '        },',
        '      ],',
        '      trailing: [',
        '        {',
        '          label: "Flag",',
        '          variant: "neutral",',
        '          onActivate: () => …,',
        '        },',
        '        {',
        '          label: "Archive",',
        '          variant: "destructive",',
        '          hasRemoval: true,',
        '          onActivate: () => …,',
        '        },',
        '      ],',
        '    }}',
        '  />',
        '</VStack>',
      ].join('\n'),
      render: props => <SwipeList behavior={props.swipeBehavior ?? 'reveal'} />,
    },
    {
      id: 'label-end',
      title: 'Badge after the label',
      description:
        'labelEndContent follows the label and wraps under it when the label fills the line.',
      props: {
        label: 'Record audio',
        description: 'Speak, and it becomes a note',
      },
      source: [
        '<VStack',
        '  gap={1}',
        '>',
        '  <Item',
        '    label="Record audio"',
        '    description="Speak, and it becomes a note"',
        '    startContent={<Icon icon="microphone" size="sm" color="secondary" />}',
        '    labelEndContent={<Badge label="Beta" appearance="outline" />}',
        '    onClick={() => …}',
        '  />',
        '  <Item',
        '    label="Ask by voice for a summary of everything shared with you this week"',
        '    startContent={<Icon icon="audioLines" size="sm" color="secondary" />}',
        '    labelEndContent={<Badge label="Beta" appearance="outline" />}',
        '    onClick={() => …}',
        '  />',
        '</VStack>',
      ].join('\n'),
      render: props => (
        <VStack gap={1}>
          <Item
            {...props}
            label={props.label ?? 'Record audio'}
            startContent={
              <Icon icon="microphone" size="sm" color="secondary" />
            }
            labelEndContent={<Badge label="Beta" appearance="outline" />}
            onClick={() => undefined}
          />
          <Item
            label="Ask by voice for a summary of everything shared with you this week"
            startContent={
              <Icon icon="audioLines" size="sm" color="secondary" />
            }
            labelEndContent={<Badge label="Beta" appearance="outline" />}
            onClick={() => undefined}
          />
        </VStack>
      ),
    },
    {
      id: 'truncation',
      title: 'Truncation and inline layout',
      props: {
        labelLines: 1,
        descriptionLines: 1,
        label:
          'A label long enough to be cut to a single line with an ellipsis',
        description:
          'And a description that is also cut to one line in this row',
      },
      source: [
        '<VStack',
        '  gap={1}',
        '>',
        '  <Item',
        '    labelLines={1}',
        '    descriptionLines={1}',
        '    label="A label long enough to be cut to a single line with an ellipsis"',
        '    description="And a description that is also cut to one line in this row"',
        '  />',
        '  <Item',
        '    labelLines={1}',
        '    descriptionLines={1}',
        '    label="Inline"',
        '    description="the description gives way first"',
        '    layout="inline"',
        '  />',
        '</VStack>',
      ].join('\n'),
      render: props => (
        <VStack gap={1}>
          <Item {...props} label={props.label ?? 'Label'} />
          <Item
            {...props}
            label="Inline"
            description="the description gives way first"
            layout="inline"
          />
        </VStack>
      ),
    },
  ],
  stories: [
    {
      id: 'end-value',
      label: 'Value before a chevron (moves under the label at large text)',
      props: {
        label: 'Container',
        endValue: '128',
        endContent: <Icon icon="chevronRight" size="sm" color="tertiary" />,
      },
    },
    {
      id: 'label-end-long',
      label: 'Badge after a long label (wraps under it)',
      props: {
        label: LONG_LABEL,
        labelEndContent: <Badge label="Beta" appearance="outline" />,
      },
    },
    {
      id: 'label-end-inline',
      label: 'Badge after the label, inline layout',
      props: {
        layout: 'inline',
        label: 'Record audio',
        description: 'Speak, and it becomes a note',
        labelEndContent: <Badge label="Beta" appearance="outline" />,
      },
    },
    {
      id: 'label-end-chevron',
      label: 'Badge after the label, chevron at the end',
      props: {
        label: 'Upload from files',
        labelEndContent: (
          <Badge label="New" variant="blue" appearance="outline" />
        ),
        endContent: <Icon icon="chevronRight" size="sm" color="tertiary" />,
        onClick: () => undefined,
      },
    },
    {
      id: 'unread-weight',
      label: 'Unread: semibold label',
      props: {
        label: 'Jordan Lee',
        description: 'Quarterly numbers are in',
        labelWeight: 'semibold',
      },
    },
    {
      id: 'node-description',
      label: 'Description as content (detail lines and a status)',
      render: props => (
        <Item
          {...props}
          label="Trail running shoes"
          description={
            <VStack gap={0.5}>
              <Text type="supporting" color="secondary">
                Size 10 · Blue
              </Text>
              <Text type="supporting" color="accent">
                Fulfilled
              </Text>
            </VStack>
          }
        />
      ),
    },
    {id: 'highlighted', label: 'Highlighted', props: {isHighlighted: true}},
    {id: 'selected', label: 'Selected', props: {isSelected: true}},
    {id: 'disabled', label: 'Disabled', props: {isDisabled: true}},
    {
      id: 'pressable-selected',
      label: 'Pressable rows, selected',
      example: 'pressable',
      props: {isSelected: true},
    },
    {
      id: 'long-press-now-playing',
      label: 'Long press, spoken “Now playing”',
      props: {...LONG_PRESS_PROPS, stateLabel: 'Now playing'},
      render: longPressRender,
    },
    {
      id: 'long-press-disabled',
      label: 'Long press, disabled',
      props: {...LONG_PRESS_PROPS, isDisabled: true},
      render: longPressRender,
    },
    {
      id: 'swipe-actions-commit',
      label: 'Swipe actions, commit',
      example: 'swipe-actions',
      props: {swipeBehavior: 'commit'},
    },
    {
      id: 'long-press',
      label: 'Long press and spoken-only state',
      props: LONG_PRESS_PROPS,
      render: longPressRender,
    },
    {
      id: 'first-line',
      label: 'Marks level with the first line',
      props: {
        align: 'first-line',
        label:
          'Deployment to the production region is waiting for an approval from the on-call owner',
      },
      render: ({description: _description, ...props}) => (
        <Item
          {...props}
          label={props.label ?? 'Waiting for approval'}
          startContent={<StatusDot variant="warning" label="Waiting" />}
          endContent={
            <Text type="supporting" color="secondary">
              5m
            </Text>
          }
        />
      ),
    },
    {
      id: 'table',
      label: 'Table rows',
      props: {density: 'table', label: 'Notifications'},
      render: ({description: _description, ...props}) => (
        <VStack gap={0}>
          <Item
            {...props}
            label={props.label ?? 'Notifications'}
            endContent={<Icon icon="chevronRight" size="sm" color="tertiary" />}
          />
          <Item
            density="table"
            label="Focus"
            description="Silence notifications while you work"
            endContent={<Icon icon="chevronRight" size="sm" color="tertiary" />}
          />
        </VStack>
      ),
    },
    {
      id: 'glyph-tone',
      label: 'Glyph in a tone',
      props: {label: 'Blue Bottle Coffee', description: 'Café · 0.3 mi'},
      render: props => (
        <VStack gap={0}>
          <Item
            {...props}
            label={props.label ?? 'Blue Bottle Coffee'}
            startContent={<ItemGlyph monogram="C" tone="orange" />}
          />
          <Item
            label="Home"
            description="Favourite"
            startContent={<ItemGlyph icon="home" tone="blue" />}
          />
          <Item
            label="Dolores Park"
            description="Park · 1.2 mi"
            startContent={<ItemGlyph icon="location" tone="green" />}
          />
        </VStack>
      ),
    },
    {
      id: 'status-mark',
      label: 'Status on the first line',
      props: {
        density: 'table',
        label: 'AlertDialog',
        description:
          'A modal dialog that interrupts the user to confirm an action or acknowledge important information',
      },
      render: props => <StatusMarkRow {...props} />,
    },
    {
      id: 'swipe-commit',
      label: 'Swipe to commit',
      props: {
        swipeBehavior: 'commit',
        label: 'Weekly digest',
        description: 'Every Monday',
      },
      render: (props, state) => {
        const [description, setDescription] = state.useValue(
          'description',
          'Every Monday',
        );
        return (
          <Item
            {...props}
            label={props.label ?? 'Weekly digest'}
            description={description ?? ''}
            swipeActions={{
              leading: [
                {
                  label: 'Read',
                  variant: 'accent',
                  onActivate: () => setDescription('Marked read'),
                },
              ],
              trailing: [
                {
                  label: 'Delete',
                  variant: 'destructive',
                  onActivate: () =>
                    setDescription('Deleted (springs back in this example)'),
                },
              ],
            }}
          />
        );
      },
    },
    {
      id: 'selected-disabled',
      label: 'Selected and disabled',
      props: {isSelected: true, isDisabled: true},
    },
    {
      id: 'highlighted-selected',
      label: 'Highlighted and selected',
      props: {isHighlighted: true, isSelected: true},
    },
    {
      id: 'label-only',
      label: 'Label only, no description',
      render: ({description: _description, ...props}) => (
        <Item {...props} label={props.label ?? 'Item label'} />
      ),
    },
    {
      id: 'empty-description',
      label: 'Empty description',
      props: {description: ''},
    },
    {id: 'long-label', label: 'Long label, wraps', props: {label: LONG_LABEL}},
    {
      id: 'long-both',
      label: 'Long label and description',
      props: {
        label: LONG_LABEL,
        description:
          'Requested by the release automation after the nightly build finished; the change touches billing, search and the notification service',
      },
    },
    {
      id: 'unbroken',
      label: 'One long unbroken word',
      props: {
        label:
          'https://example.com/deployments/production/us-east/2026-11-07/approval-request-4821',
      },
    },
    {
      id: 'non-latin',
      label: 'Non-Latin label and description',
      props: {label: '李小龍', description: 'مرحبا بالعالم'},
    },
    {
      id: 'mixed-scripts',
      label: 'Mixed scripts',
      props: {
        label: 'Release 路线图 خريطة',
        description: 'Notes · 备注 · ملاحظات',
      },
    },
    {
      id: 'two-label-lines',
      label: 'Label cut after two lines',
      props: {label: LONG_LABEL, labelLines: 2},
    },
    {
      id: 'inline-long',
      label: 'Inline layout, long words',
      props: {
        layout: 'inline',
        label: LONG_LABEL,
        description: 'Waiting for approval',
      },
    },
    {id: 'compact', label: 'Compact density', props: {density: 'compact'}},
    {id: 'spacious', label: 'Spacious density', props: {density: 'spacious'}},
    {
      id: 'link-row',
      label: 'Link row',
      props: {
        href: 'https://example.com/privacy',
        label: 'Privacy policy',
        description: 'Opens the policy page',
      },
    },
    {
      id: 'link-disabled',
      label: 'Link row, disabled',
      props: {
        href: 'https://example.com/privacy',
        label: 'Privacy policy',
        description: 'Opens the policy page',
        isDisabled: true,
      },
    },
    {
      id: 'pressable-disabled',
      label: 'Pressable rows, disabled',
      example: 'pressable',
      props: {isDisabled: true},
    },
    {
      id: 'with-marker',
      label: 'With a marker',
      props: {marker: <StatusDot variant="success" label="Online" />},
    },
    {
      id: 'slots-long-label',
      label: 'Icon and badge with a long label',
      example: 'slots',
      props: {label: LONG_LABEL},
    },
    {
      id: 'wide-end-content',
      label: 'Wide end content',
      render: props => (
        <Item
          {...props}
          label={props.label ?? 'Item label'}
          endContent={
            <Badge label="Waiting for two more approvals" variant="warning" />
          }
        />
      ),
    },
    {
      id: 'many-rows',
      label: 'Twenty-four rows',
      render: ({description: _description, ...props}) => (
        <VStack gap={0}>
          {MANY_ROWS.map(row => (
            <Item
              key={row}
              {...props}
              label={row}
              description="Last message yesterday"
              onClick={() => undefined}
            />
          ))}
        </VStack>
      ),
    },
    {
      id: 'glyph-long-monogram',
      label: 'Glyph with a long monogram and label',
      example: 'glyph',
      render: props => (
        <Item
          {...props}
          label={LONG_LABEL}
          startContent={<ItemGlyph monogram="WXYZ" />}
        />
      ),
    },
  ],
});

/** Doc-site sample: three swipeable rows; Archive holds a row out and the sample then removes it. */
function SwipeList({
  behavior,
}: {
  behavior: 'reveal' | 'commit';
}): React.JSX.Element {
  const [rows, setRows] = React.useState([
    'Quarterly report',
    'Design review notes',
    'Team offsite plan',
  ]);
  const senders: Record<string, string> = {
    'Quarterly report': 'Ada Park',
    'Design review notes': 'Sam Li',
    'Team offsite plan': 'Lee Chen',
  };
  const [status, setStatus] = React.useState<Record<string, string>>({});
  const note = (row: string, words: string) =>
    setStatus(previous => ({...previous, [row]: words}));
  return (
    <VStack gap={0}>
      {rows.map(row => {
        const archive: ItemSwipeAction = {
          label: 'Archive',
          variant: 'destructive',
          hasRemoval: true,
          onActivate: () =>
            setRows(previous => previous.filter(entry => entry !== row)),
        };
        const flag: ItemSwipeAction = {
          label: 'Flag',
          variant: 'neutral',
          onActivate: () => note(row, 'Flagged'),
        };
        return (
          <Item
            key={row}
            label={row}
            description={status[row] ?? senders[row] ?? ''}
            onClick={() => note(row, 'Opened')}
            swipeBehavior={behavior}
            swipeActions={{
              leading: [
                {
                  label: 'Unread',
                  variant: 'accent',
                  onActivate: () => note(row, 'Marked unread'),
                },
              ],
              trailing: behavior === 'commit' ? [archive] : [flag, archive],
            }}
          />
        );
      })}
      {rows.length === 0 ? (
        <Text type="supporting" color="secondary">
          Every row archived.
        </Text>
      ) : null}
    </VStack>
  );
}
