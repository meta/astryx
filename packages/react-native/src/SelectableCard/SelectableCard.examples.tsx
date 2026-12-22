// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {Heading} from '../Heading/Heading';
import {SampleFrame} from '../Layout/internal/samples';
import {Text} from '../Text/Text';
import {VStack} from '../VStack/VStack';
import {SelectableCard, type SelectableCardProps} from './SelectableCard';
import {SELECTABLE_CARD_CONTRACT} from './SelectableCard.contract';

// The manifest's demo content uses web playground element names (dropped by seed), so the default draws this stand-in.
const plan = (
  <VStack gap={1}>
    <Heading level={3}>Pro plan</Heading>
    <Text>$29/month, unlimited projects and priority support.</Text>
  </VStack>
);

// Shown prices are short ("$5/mo") so they never wrap; the label says them in full words.
const ADD_ONS = [
  {id: 'storage', name: 'Extra storage', price: '$5/mo', spoken: '$5 a month'},
  {
    id: 'support',
    name: 'Priority support',
    price: '$19/mo',
    spoken: '$19 a month',
  },
  {id: 'audit', name: 'Audit log', price: '$9/mo', spoken: '$9 a month'},
] as const;

/** Several add-ons can be on at once: the owner keeps the set of chosen ids. */
function AddOns(props: Partial<SelectableCardProps>): React.JSX.Element {
  const [chosen, setChosen] = React.useState<ReadonlySet<string>>(
    () => new Set(['storage']),
  );
  const toggle = (id: string, isOn: boolean) =>
    setChosen(current => {
      const next = new Set(current);
      if (isOn) {
        next.add(id);
      } else {
        next.delete(id);
      }
      return next;
    });
  return (
    <SampleFrame>
      <VStack gap={2}>
        {ADD_ONS.map(entry => (
          <SelectableCard
            key={entry.id}
            {...props}
            label={`${entry.name}, ${entry.spoken}`}
            isSelected={chosen.has(entry.id)}
            onChange={isOn => toggle(entry.id, isOn)}>
            <VStack gap={1}>
              <Text weight="semibold">{entry.name}</Text>
              <Text type="supporting">{entry.price}</Text>
            </VStack>
          </SelectableCard>
        ))}
      </VStack>
    </SampleFrame>
  );
}

export const examples = defineExamples<SelectableCardProps>({
  name: 'SelectableCard',
  status: 'partial',
  gaps: [
    {
      kind: 'platform',
      text: 'press feedback follows core’s touch press model for cards (useRowPressFeedback: 150 ms onset, a flash for a quick tap, a fade over motion.medium; Android ripple); in light mode `color.overlayPressed` reads lighter than UIKit’s list highlight, and the feel is unverified on a device',
    },
    {
      kind: 'missing',
      text: 'a screen reader reads the card as one checkbox named by label; press controls nested inside are not separate screen-reader elements',
    },
    {
      kind: 'missing',
      text: 'disabled content is not dimmed (no opacity): only children that inherit the owner colour draw in the disabled ink',
    },
    {
      kind: 'missing',
      text: 'a selection ring colour for a theme-added variant (core --selectable-card-ring-color) is not offered: variants are a closed set',
    },
    {
      kind: 'missing',
      text: 'padding defaults to spacing step 4 under every theme (no theme card-padding token); width, height and maxWidth are web-only',
    },
  ],
  platforms: ['ios', 'android'],
  grid: ['variant', 'elevation'],
  examples: [
    {
      id: 'default',
      title: 'Selectable plan card',
      props: seed<SelectableCardProps>(
        'SelectableCard',
        SELECTABLE_CARD_CONTRACT,
      ),
      source: [
        '<SelectableCard',
        '  label="Pro plan"',
        '  isSelected',
        '  padding={4}',
        '  onChange={setIsSelected}',
        '>',
        '  <VStack gap={1}>',
        '    <Heading level={3}>Pro plan</Heading>',
        '    <Text>',
        '      $29/month, unlimited projects and priority support.',
        '    </Text>',
        '  </VStack>',
        '</SelectableCard>',
      ].join('\n'),
      render: (props, state) => {
        const [isSelected, setSelected] = state.useValue(
          'isSelected',
          props.isSelected ?? true,
        );
        return (
          <SampleFrame>
            <SelectableCard
              label="Pro plan"
              {...props}
              isSelected={isSelected}
              onChange={setSelected}>
              {props.children ?? plan}
            </SelectableCard>
          </SampleFrame>
        );
      },
    },
    {
      id: 'add-ons',
      title: 'Add-ons',
      description: 'Any number can be on; for one choice, use RadioList.',
      props: {},
      source: [
        '<VStack',
        '  gap={2}',
        '>',
        '  <SelectableCard',
        '    label="Extra storage, $5 a month"',
        '    isSelected',
        '    onChange={() => …}',
        '  >',
        '    <VStack gap={1}>',
        '      <Text weight="semibold">Extra storage</Text>',
        '      <Text type="supporting">$5/mo</Text>',
        '    </VStack>',
        '  </SelectableCard>',
        '  <SelectableCard',
        '    label="Priority support, $19 a month"',
        '    isSelected={false}',
        '    onChange={() => …}',
        '  >',
        '    <VStack gap={1}>',
        '      <Text weight="semibold">Priority support</Text>',
        '      <Text type="supporting">$19/mo</Text>',
        '    </VStack>',
        '  </SelectableCard>',
        '  <SelectableCard',
        '    label="Audit log, $9 a month"',
        '    isSelected={false}',
        '    onChange={() => …}',
        '  >',
        '    <VStack gap={1}>',
        '      <Text weight="semibold">Audit log</Text>',
        '      <Text type="supporting">$9/mo</Text>',
        '    </VStack>',
        '  </SelectableCard>',
        '</VStack>',
      ].join('\n'),
      render: props => <AddOns {...props} />,
    },
  ],
  stories: [
    {id: 'unselected', label: 'Not selected', props: {isSelected: false}},
    {id: 'disabled', label: 'Disabled', props: {isDisabled: true}},
    // Edge cases.
    {
      id: 'disabled-unselected',
      label: 'Disabled, not selected',
      props: {isDisabled: true, isSelected: false},
    },
    {
      id: 'empty',
      label: 'No content',
      render: (props, state) => {
        const [isSelected, setSelected] = state.useValue(
          'isSelected',
          props.isSelected ?? true,
        );
        return (
          <SampleFrame>
            <SelectableCard
              label="Empty card"
              {...props}
              isSelected={isSelected}
              onChange={setSelected}
            />
          </SampleFrame>
        );
      },
    },
    {
      id: 'long-text',
      label: 'Long title and description',
      props: {
        label: 'Enterprise plan with dedicated support',
        children: (
          <VStack gap={1}>
            <Heading level={3}>
              Enterprise plan with dedicated support, single sign-on and audit
              logs
            </Heading>
            <Text>
              $129 per member each month, billed annually, with unlimited
              projects, a 99.99% uptime commitment and a named account manager
              who joins your quarterly reviews.
            </Text>
          </VStack>
        ),
      },
    },
    {
      id: 'unbroken-word',
      label: 'Unbroken URL',
      props: {
        label: 'Custom domain',
        children: (
          <Text>
            https://workspace.example.com/organizations/design-systems-collective/billing/plans/enterprise
          </Text>
        ),
      },
    },
    {
      id: 'non-latin',
      label: 'Chinese and Arabic content',
      props: {
        label: '专业版 · الخطة الاحترافية',
        children: (
          <VStack gap={1}>
            <Heading level={3}>专业版</Heading>
            <Text>الخطة الاحترافية: مشاريع غير محدودة ودعم ذو أولوية</Text>
          </VStack>
        ),
      },
    },
    {id: 'no-padding', label: 'No padding', props: {padding: 0}},
    {id: 'largest-padding', label: 'Largest padding', props: {padding: 10}},
    {
      id: 'high-elevation',
      label: 'High elevation, selected',
      props: {elevation: 'high'},
    },
    {
      id: 'colour-disabled',
      label: 'Coloured, disabled',
      props: {variant: 'purple', isDisabled: true},
    },
    {
      id: 'transparent-unselected',
      label: 'Transparent, not selected',
      props: {variant: 'transparent', isSelected: false},
    },
    {
      id: 'many-cards',
      label: 'Twenty cards',
      render: props => (
        <SampleFrame>
          <VStack gap={2}>
            {Array.from({length: 20}, (_, index) => (
              <SelectableCard
                key={index}
                {...props}
                label={`Workspace ${index + 1}`}
                isSelected={index % 3 === 0}
                onChange={() => undefined}>
                <Text>{`Workspace ${index + 1}`}</Text>
              </SelectableCard>
            ))}
          </VStack>
        </SampleFrame>
      ),
    },
    {
      id: 'add-ons-disabled',
      label: 'Add-ons, disabled',
      example: 'add-ons',
      props: {isDisabled: true},
    },
  ],
});
