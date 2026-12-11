// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {Card} from '../Card/Card';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {HStack} from '../HStack/HStack';
import {Icon} from '../Icon/Icon';
import {Text} from '../Text/Text';
import {VStack} from '../VStack/VStack';
import {Collapsible, type CollapsibleProps} from './Collapsible';
import {COLLAPSIBLE_CONTRACT} from './Collapsible.contract';

export const examples = defineExamples<CollapsibleProps>({
  name: 'Collapsible',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: 'animatedLayout is web-only (no portable type): the content after a Collapsible moves with the next layout pass (LayoutAnimation), not on a shared motion role up to a container',
    },
  ],
  platforms: ['ios', 'android'],
  grid: ['chevronPosition'],
  examples: [
    {
      id: 'default',
      title: 'Collapsible',
      props: {
        ...seed<CollapsibleProps>('Collapsible', COLLAPSIBLE_CONTRACT),
        trigger: 'Order details',
        children: <Text>2 items, shipped Monday.</Text>,
      },
      source: [
        '<Card>',
        '  <Collapsible',
        '    trigger="Order details"',
        '    isOpen',
        '    onOpenChange={setIsOpen}',
        '  >',
        '    <Text>2 items, shipped Monday.</Text>',
        '  </Collapsible>',
        '</Card>',
      ].join('\n'),
      render: (props, state) => {
        const [isOpen = true, setOpen] = state.useValue(
          'isOpen',
          props.isOpen ?? true,
        );
        return (
          <Card>
            <Collapsible
              trigger="Order details"
              {...props}
              isOpen={isOpen}
              onOpenChange={setOpen}
            />
          </Card>
        );
      },
    },
    {
      id: 'uncontrolled',
      title: 'Starts closed, keeps its own state',
      props: {defaultIsOpen: false},
      source: [
        '<Card>',
        '  <Collapsible',
        '    defaultIsOpen={false}',
        '    trigger="Shipping and returns"',
        '  >',
        '    <Text>',
        '      Orders ship within two business days. Returns are free for 30 days.',
        '    </Text>',
        '  </Collapsible>',
        '</Card>',
      ].join('\n'),
      render: props => (
        <Card>
          <Collapsible {...props} trigger="Shipping and returns">
            <Text>
              Orders ship within two business days. Returns are free for 30
              days.
            </Text>
          </Collapsible>
        </Card>
      ),
    },
    {
      id: 'custom-trigger',
      title: 'Trigger with an icon and supporting words',
      props: {chevronPosition: 'start'},
      source: [
        '<Card>',
        '  <Collapsible',
        '    chevronPosition="start"',
        '    trigger={',
        '      <HStack gap={2} vAlign="center">',
        '        <Icon icon="info" size="sm" />',
        '        <VStack>',
        '          <Text weight="medium">Billing details</Text>',
        '          <Text type="supporting" color="secondary">',
        '            Card ending 4242',
        '          </Text>',
        '        </VStack>',
        '      </HStack>',
        '    }',
        '  >',
        '    <Text>',
        '      Next invoice on the 1st. Change the card from the billing page.',
        '    </Text>',
        '  </Collapsible>',
        '</Card>',
      ].join('\n'),
      render: props => (
        <Card>
          <Collapsible
            {...props}
            trigger={
              <HStack gap={2} vAlign="center">
                <Icon icon="info" size="sm" />
                <VStack>
                  <Text weight="medium">Billing details</Text>
                  <Text type="supporting" color="secondary">
                    Card ending 4242
                  </Text>
                </VStack>
              </HStack>
            }>
            <Text>
              Next invoice on the 1st. Change the card from the billing page.
            </Text>
          </Collapsible>
        </Card>
      ),
    },
  ],
  stories: [
    {id: 'closed', label: 'Closed', props: {isOpen: false}},
    {id: 'disabled', label: 'Disabled', props: {isDisabled: true}},
    {
      id: 'disabled-open',
      label: 'Disabled, open',
      props: {isDisabled: true, isOpen: true},
    },
    {
      id: 'disabled-closed',
      label: 'Disabled, closed',
      props: {isDisabled: true, isOpen: false},
    },
    {
      id: 'chevron-start-closed',
      label: 'Chevron at the start, closed',
      props: {chevronPosition: 'start', isOpen: false},
    },
    {
      id: 'long-trigger',
      label: 'Long trigger, wraps',
      props: {
        trigger:
          'Order details, including every item, the shipping address, the delivery window and the payment method used',
      },
    },
    {
      id: 'long-trigger-start',
      label: 'Long trigger, chevron at the start',
      props: {
        chevronPosition: 'start',
        trigger:
          'Order details, including every item, the shipping address, the delivery window and the payment method used',
      },
    },
    {
      id: 'long-word',
      label: 'A very long word in the trigger',
      props: {
        trigger:
          'Donaudampfschifffahrtsgesellschaftskapitänswitwenrentenauszahlungsstelle',
      },
    },
    {
      id: 'mixed-scripts',
      label: 'Chinese and Arabic',
      props: {
        trigger: '订单详情',
        children: <Text>تم شحن عنصرين يوم الاثنين.</Text>,
      },
    },
    {id: 'short-trigger', label: 'One-word trigger', props: {trigger: 'More'}},
    {id: 'no-content', label: 'No content, open', props: {children: undefined}},
    {
      id: 'long-content',
      label: 'Long content',
      props: {
        children: (
          <VStack gap={2}>
            {Array.from({length: 12}, (_, i) => (
              <Text
                key={
                  i
                }>{`Item ${i + 1}: Wireless headphones, quantity 1, shipped Monday from the Reno warehouse.`}</Text>
            ))}
          </VStack>
        ),
      },
    },
    {
      id: 'nested',
      label: 'Nested three deep',
      render: () => (
        <Card>
          <Collapsible trigger="Orders" defaultIsOpen>
            <Collapsible trigger="October" defaultIsOpen>
              <Collapsible trigger="Order 1042" defaultIsOpen>
                <Text>2 items, shipped Monday.</Text>
              </Collapsible>
            </Collapsible>
          </Collapsible>
        </Card>
      ),
    },
    {
      id: 'uncontrolled-open',
      label: 'Starts open, keeps its own state',
      example: 'uncontrolled',
      props: {defaultIsOpen: true},
    },
    {
      id: 'uncontrolled-disabled',
      label: 'Starts closed, disabled',
      example: 'uncontrolled',
      props: {isDisabled: true},
    },
    {
      id: 'custom-trigger-open',
      label: 'Trigger with an icon, open',
      example: 'custom-trigger',
      props: {defaultIsOpen: true},
    },
    {
      id: 'custom-trigger-end',
      label: 'Trigger with an icon, chevron at the end',
      example: 'custom-trigger',
      props: {chevronPosition: 'end'},
    },
  ],
});
