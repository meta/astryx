// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {View} from 'react-native';
import {Button} from '../Button/Button';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import type {ExampleState} from '../examples/types';
import {Heading} from '../Heading/Heading';
import {Text} from '../Text/Text';
import {HoverCard, type HoverCardProps} from './HoverCard';
import {HOVER_CARD_CONTRACT} from './HoverCard.contract';
import {useHoverCardStyles} from './HoverCard.styles';

// The manifest's demoDefaults wrap a Link (another batch, not exported yet), so the seed keeps `content` and the
// trigger is text, which HoverCard turns into words with core's dashed hover indication.
const SEEDABLE = {
  ...HOVER_CARD_CONTRACT,
  core: Object.fromEntries(
    Object.entries(HOVER_CARD_CONTRACT.core).filter(
      ([prop]) => prop !== 'children',
    ),
  ),
};

function Row({children}: {children: React.ReactNode}): React.JSX.Element {
  const styles = useHoverCardStyles();
  return <View style={styles.sample.row}>{children}</View>;
}

function ProfileCard(): React.JSX.Element {
  const styles = useHoverCardStyles();
  return (
    <View style={styles.sample.column}>
      <Heading level={4}>Ada Lovelace</Heading>
      <Text type="supporting" color="secondary">
        Analyst · London
      </Text>
      <Button label="Follow" variant="primary" size="sm" />
    </View>
  );
}

const LONG_DETAILS =
  'Shared with the design, research and engineering teams, plus four guests from the partner agency who can comment but not edit.';
const MANY_PEOPLE = [
  'Ada Lovelace',
  'Grace Hopper',
  'Alan Turing',
  'Katherine Johnson',
  'Edsger Dijkstra',
  'Barbara Liskov',
  'Donald Knuth',
  'Margaret Hamilton',
  'Tim Berners-Lee',
  'Frances Allen',
  'Dennis Ritchie',
  'Radia Perlman',
  'Ken Thompson',
  'Hedy Lamarr',
  'John McCarthy',
  'Shafi Goldwasser',
  'Leslie Lamport',
  'Annie Easley',
  'Claude Shannon',
  'Jean Sammet',
];

/** A story's card: a controlled HoverCard around its own trigger and content (the story's props over the example's). */
function StoryCard({
  props,
  state,
  content,
  children,
}: {
  props: Partial<HoverCardProps>;
  state: ExampleState<HoverCardProps>;
  content: React.ReactNode;
  children: React.ReactNode;
}): React.JSX.Element {
  const [isOpen, setOpen] = state.useValue('isOpen', props.isOpen ?? false);
  return (
    <Row>
      <HoverCard
        {...props}
        content={content}
        isOpen={isOpen ?? false}
        onOpenChange={setOpen}>
        {children}
      </HoverCard>
    </Row>
  );
}

export const examples = defineExamples<HoverCardProps>({
  name: 'HoverCard',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: 'Position is measured when the card opens and when the trigger’s own layout changes; it does not follow a trigger an ancestor scrolls while open.',
    },
    {
      kind: 'platform',
      text: 'Without a LayerProvider the card draws in place beside the trigger (no flip, no clamp) and a tap outside does not close it.',
    },
    {
      kind: 'platform',
      text: 'focusTrigger "auto" opens on every focus of the trigger, as "always" does: React Native reports no keyboard-only (focus-visible) distinction.',
    },
    {
      kind: 'missing',
      text: 'Escape returns no focus to the trigger: its wrapper is not an element a screen reader can focus (the child control is), and the card holds no ref to that child, so the shared focus-return helper is not wired.',
    },
  ],
  platforms: ['ios', 'android'],
  grid: ['placement', 'alignment'],
  examples: [
    {
      id: 'default',
      title: 'Text trigger',
      description:
        'On touch a tap on the words opens it and a tap outside closes it; a mouse pointer opens it after 300 ms.',
      props: {
        ...seed<HoverCardProps>('HoverCard', SEEDABLE),
        content: <Text type="body">Additional details about these words.</Text>,
      },
      source: [
        '<HoverCard',
        '  content={',
        '    <Text type="body">',
        '      Additional details about these words.',
        '    </Text>',
        '  }',
        '  isOpen={false}',
        '  onOpenChange={setIsOpen}',
        '>',
        '  Tap for details',
        '</HoverCard>',
      ].join('\n'),
      render: (props, state) => {
        const [isOpen, setOpen] = state.useValue(
          'isOpen',
          props.isOpen ?? false,
        );
        return (
          <Row>
            <HoverCard
              {...props}
              content={
                props.content ?? (
                  <Text>Additional details about these words.</Text>
                )
              }
              isOpen={isOpen ?? false}
              onOpenChange={setOpen}>
              Tap for details
            </HoverCard>
          </Row>
        );
      },
    },
    {
      id: 'profile-card',
      title: 'Profile card with an action',
      description:
        'A named card, announced as a dialog, with a follow-up action inside.',
      props: {label: 'Ada Lovelace'},
      source: [
        '<HoverCard',
        '  label="Ada Lovelace"',
        '  content={',
        '    <>',
        '      <Heading level={4}>Ada Lovelace</Heading>',
        '      <Text type="supporting" color="secondary">',
        '        Analyst · London',
        '      </Text>',
        '      <Button label="Follow" variant="primary" size="sm" />',
        '    </>',
        '  }',
        '  isOpen={false}',
        '  onOpenChange={setIsOpen}',
        '>',
        '  Ada Lovelace',
        '</HoverCard>',
      ].join('\n'),
      render: (props, state) => {
        const [isOpen, setOpen] = state.useValue('isOpen', false);
        return (
          <Row>
            <HoverCard
              {...props}
              content={<ProfileCard />}
              isOpen={isOpen ?? false}
              onOpenChange={setOpen}>
              Ada Lovelace
            </HoverCard>
          </Row>
        );
      },
    },
    {
      id: 'button-trigger',
      title: 'Element trigger that acts on its own',
      description:
        'With touchTrigger "auto" a tap belongs to the button; "always" makes a tap open the card instead.',
      props: {touchTrigger: 'always'},
      source: [
        '<HoverCard',
        '  touchTrigger="always"',
        '  content={<Text>Shared with 4 people.</Text>}',
        '  isOpen={false}',
        '  onOpenChange={setIsOpen}',
        '>',
        '  <Button label="Sharing" variant="secondary" />',
        '</HoverCard>',
      ].join('\n'),
      render: (props, state) => {
        const [isOpen, setOpen] = state.useValue('isOpen', false);
        return (
          <Row>
            <HoverCard
              {...props}
              content={<Text>Shared with 4 people.</Text>}
              isOpen={isOpen ?? false}
              onOpenChange={setOpen}>
              <Button label="Sharing" variant="secondary" />
            </HoverCard>
          </Row>
        );
      },
    },
  ],
  stories: [
    {id: 'open', label: 'Open', props: {isOpen: true}},
    {
      id: 'below-start',
      label: 'Open, below and start-aligned',
      props: {isOpen: true, placement: 'below', alignment: 'start'},
    },
    {id: 'disabled', label: 'Disabled', props: {isEnabled: false}},
    {
      id: 'profile-card-open',
      label: 'Profile card, open',
      example: 'profile-card',
      props: {isOpen: true},
    },
    {
      id: 'button-trigger-open',
      label: 'Button trigger, open',
      example: 'button-trigger',
      props: {isOpen: true},
    },
    {
      id: 'button-trigger-auto',
      label: 'Button trigger, a tap presses the button',
      example: 'button-trigger',
      props: {touchTrigger: 'auto'},
    },
    {
      id: 'button-trigger-no-touch',
      label: 'Button trigger, touch never opens',
      example: 'button-trigger',
      props: {touchTrigger: 'none'},
    },
    {
      id: 'open-below',
      label: 'Open, below',
      props: {isOpen: true, placement: 'below'},
    },
    {
      id: 'open-start',
      label: 'Open, at the start side',
      props: {isOpen: true, placement: 'start'},
    },
    {
      id: 'open-end',
      label: 'Open, at the end side, end-aligned',
      props: {isOpen: true, placement: 'end', alignment: 'end'},
    },
    {
      id: 'disabled-open',
      label: 'Disabled while held open',
      props: {isEnabled: false, isOpen: true},
    },
    {
      id: 'focus-never',
      label: 'Focus never opens',
      props: {focusTrigger: 'none'},
    },
    {
      id: 'focus-always',
      label: 'Focus always opens',
      props: {focusTrigger: 'always'},
    },
    {
      id: 'no-delay',
      label: 'Opens and closes at once',
      props: {delay: 0, hideDelay: 0},
    },
    {
      id: 'long-trigger',
      label: 'Long trigger, wraps to two lines',
      render: (props, state) => (
        <StoryCard
          props={props}
          state={state}
          content={<Text>Additional details about these words.</Text>}>
          The quarterly planning document that the whole team edits before the
          offsite
        </StoryCard>
      ),
    },
    {
      id: 'long-content',
      label: 'Long content, open',
      props: {isOpen: true},
      render: (props, state) => (
        <StoryCard
          props={props}
          state={state}
          content={<Text>{LONG_DETAILS}</Text>}>
          Sharing
        </StoryCard>
      ),
    },
    {
      id: 'unbroken-content',
      label: 'One long unbroken URL, open',
      props: {isOpen: true},
      render: (props, state) => (
        <StoryCard
          props={props}
          state={state}
          content={
            <Text>
              https://example.com/workspace/documents/quarterly-planning-offsite-2026-final
            </Text>
          }>
          Link
        </StoryCard>
      ),
    },
    {
      id: 'non-latin',
      label: 'Non-Latin trigger and content, open',
      props: {isOpen: true, label: '李小龍'},
      render: (props, state) => (
        <StoryCard
          props={props}
          state={state}
          content={<Text>مرحبا بالعالم · 武術家與演員</Text>}>
          李小龍
        </StoryCard>
      ),
    },
    {
      id: 'many-rows',
      label: 'Twenty rows of content, open',
      props: {isOpen: true, label: 'Shared with'},
      render: (props, state) => (
        <StoryCard
          props={props}
          state={state}
          content={
            <View>
              {MANY_PEOPLE.map(name => (
                <Text key={name}>{name}</Text>
              ))}
            </View>
          }>
          Shared with 20 people
        </StoryCard>
      ),
    },
    {
      id: 'single-character',
      label: 'One-character trigger',
      render: (props, state) => (
        <StoryCard
          props={props}
          state={state}
          content={<Text>Footnote: figures are before tax.</Text>}>
          *
        </StoryCard>
      ),
    },
  ],
});
