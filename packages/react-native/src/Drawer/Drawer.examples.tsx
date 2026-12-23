// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {View} from 'react-native';
import {Button} from '../Button/Button';
import {defineExamples} from '../examples/defineExamples';
import type {ExampleState} from '../examples/types';
import {seed} from '../examples/seed';
import {HStack} from '../HStack/HStack';
import {Text} from '../Text/Text';
import {TextInput} from '../TextInput/TextInput';
import {VStack} from '../VStack/VStack';
import {Drawer, type DrawerProps} from './Drawer';
import {DRAWER_CONTRACT} from './Drawer.contract';
import {useDrawerStyles} from './Drawer.styles';
import {DrawerHeader} from './DrawerHeader';

// The manifest's demoDefaults put a Section (another batch, not exported yet) in `children`; the seed keeps the
// non-slot props (isOpen, label). Core composes the header, body and footer with Layout (another batch); here a
// VStack holds DrawerHeader and the body.
const SEEDABLE = {
  ...DRAWER_CONTRACT,
  core: Object.fromEntries(
    Object.entries(DRAWER_CONTRACT.core).filter(
      ([prop]) => prop !== 'children',
    ),
  ),
};

function Frame({children}: {children: React.ReactNode}): React.JSX.Element {
  const styles = useDrawerStyles();
  return <View style={styles.sample.column}>{children}</View>;
}

/** The drawers' body: an order's details (the page behind is an order list). */
function OrderDetails(): React.JSX.Element {
  return (
    <VStack gap={1}>
      <Text>Order 1042</Text>
      <Text type="supporting" color="secondary">
        Shipped · 3 items
      </Text>
      <Text type="supporting" color="secondary">
        $184.00
      </Text>
    </VStack>
  );
}

/** The edit form's one field. */
function HostField(): React.JSX.Element {
  const [host, setHost] = React.useState('build-04.example.com');
  return <TextInput label="Host name" value={host} onChange={setHost} />;
}

function drawer(
  trigger: string,
  label: string,
  body: (close: () => void) => React.ReactNode,
) {
  return (props: Partial<DrawerProps>, state: ExampleState<DrawerProps>) => {
    const [isOpen, setOpen] = state.useValue('isOpen', false);
    const close = () => setOpen(false);
    return (
      <Frame>
        <Button
          label={trigger}
          variant="secondary"
          onClick={() => setOpen(true)}
        />
        <Drawer
          {...props}
          label={props.label ?? label}
          isOpen={isOpen ?? false}
          onOpenChange={setOpen}>
          {body(close)}
        </Drawer>
      </Frame>
    );
  };
}

export const examples = defineExamples<DrawerProps>({
  name: 'Drawer',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: 'Screen-reader focus is not moved into the drawer or returned to its opener by the library (the shared focus helpers are not wired: the drawer holds no ref to its opener and its content is the caller’s); the system Modal does that for a modal drawer (not measured), and a non-modal drawer in the layer gets no focus move.',
    },
    {
      kind: 'missing',
      text: 'No element is focused on open (core’s data-autofocus has no React Native equivalent).',
    },
  ],
  platforms: ['ios', 'android'],
  covers: ['DrawerHeader'],
  examples: [
    {
      id: 'default',
      title: 'Basic',
      description: 'Modal by default: the scrim dims the page.',
      props: {...seed<DrawerProps>('Drawer', SEEDABLE)},
      source: [
        '<>',
        '  <Button',
        '    label="Open drawer"',
        '    variant="secondary"',
        '    onClick={() => …}',
        '  />',
        '  <Drawer',
        '    isOpen={false}',
        '    label="Details"',
        '    onOpenChange={setIsOpen}',
        '  >',
        '    <VStack gap={3}>',
        '      <DrawerHeader title="Details" onOpenChange={close} />',
        '      <VStack gap={1}>',
        '        <Text>Order 1042</Text>',
        '        <Text type="supporting" color="secondary">',
        '          Shipped · 3 items',
        '        </Text>',
        '        <Text type="supporting" color="secondary">',
        '          $184.00',
        '        </Text>',
        '      </VStack>',
        '    </VStack>',
        '  </Drawer>',
        '</>',
      ].join('\n'),
      render: drawer('Open drawer', 'Details', close => (
        <VStack gap={3}>
          <DrawerHeader title="Details" onOpenChange={close} />
          <OrderDetails />
        </VStack>
      )),
    },
    {
      id: 'non-modal',
      title: 'Modal or non-modal (hasScrim)',
      description: 'Without a scrim the page behind stays interactive.',
      props: {hasScrim: false},
      source: [
        '<>',
        '  <Button',
        '    label="Open panel"',
        '    variant="secondary"',
        '    onClick={() => …}',
        '  />',
        '  <Drawer',
        '    hasScrim={false}',
        '    label="Details"',
        '    isOpen={false}',
        '    onOpenChange={setIsOpen}',
        '  >',
        '    <VStack gap={3}>',
        '      <DrawerHeader title="Details" onOpenChange={close} />',
        '      <VStack gap={1}>',
        '        <Text>Order 1042</Text>',
        '        <Text type="supporting" color="secondary">',
        '          Shipped · 3 items',
        '        </Text>',
        '        <Text type="supporting" color="secondary">',
        '          $184.00',
        '        </Text>',
        '      </VStack>',
        '    </VStack>',
        '  </Drawer>',
        '</>',
      ].join('\n'),
      render: drawer('Open panel', 'Details', close => (
        <VStack gap={3}>
          <DrawerHeader title="Details" onOpenChange={close} />
          <OrderDetails />
        </VStack>
      )),
    },
    {
      id: 'edit-form',
      title: 'Edit form with footer actions',
      description: 'A stray tap on the scrim does not discard edits.',
      props: {purpose: 'form'},
      source: [
        '<>',
        '  <Button',
        '    label="Edit host"',
        '    variant="secondary"',
        '    onClick={() => …}',
        '  />',
        '  <Drawer',
        '    purpose="form"',
        '    label="Edit host"',
        '    isOpen={false}',
        '    onOpenChange={setIsOpen}',
        '  >',
        '    <VStack gap={3}>',
        '      <DrawerHeader title="Edit host" onOpenChange={close} />',
        '      <TextInput',
        '        label="Host name"',
        '        value="build-04.example.com"',
        '        onChange={setValue}',
        '      />',
        '      <HStack gap={2} hAlign="end">',
        '        <Button',
        '          label="Cancel"',
        '          variant="secondary"',
        '          onClick={close}',
        '        />',
        '        <Button label="Save" variant="primary" onClick={close} />',
        '      </HStack>',
        '    </VStack>',
        '  </Drawer>',
        '</>',
      ].join('\n'),
      render: drawer('Edit host', 'Edit host', close => (
        <VStack gap={3}>
          <DrawerHeader title="Edit host" onOpenChange={close} />
          <HostField />
          <HStack gap={2} hAlign="end">
            <Button label="Cancel" variant="secondary" onClick={close} />
            <Button label="Save" variant="primary" onClick={close} />
          </HStack>
        </VStack>
      )),
    },
    {
      id: 'start-edge',
      title: 'Slide in from the start edge',
      description:
        'The left edge in left-to-right layouts; it mirrors under right-to-left.',
      props: {side: 'start'},
      source: [
        '<>',
        '  <Button',
        '    label="Open navigation"',
        '    variant="secondary"',
        '    onClick={() => …}',
        '  />',
        '  <Drawer',
        '    side="start"',
        '    label="Navigation"',
        '    isOpen={false}',
        '    onOpenChange={setIsOpen}',
        '  >',
        '    <VStack gap={2}>',
        '      <DrawerHeader title="Navigation" onOpenChange={close} />',
        '      <Button label="Inbox" variant="ghost" onClick={close} />',
        '      <Button label="Archive" variant="ghost" onClick={close} />',
        '    </VStack>',
        '  </Drawer>',
        '</>',
      ].join('\n'),
      render: drawer('Open navigation', 'Navigation', close => (
        <VStack gap={2}>
          <DrawerHeader title="Navigation" onOpenChange={close} />
          <Button label="Inbox" variant="ghost" onClick={close} />
          <Button label="Archive" variant="ghost" onClick={close} />
        </VStack>
      )),
    },
  ],
  stories: [
    {id: 'open', label: 'Open', props: {isOpen: true}},
    {
      id: 'default-start-edge',
      label: 'Open from the start edge',
      props: {isOpen: true, side: 'start'},
    },
    {id: 'flush', label: 'Open, no padding', props: {isOpen: true, padding: 0}},
    {
      id: 'full-width-on-mobile',
      label: 'Open, full width on mobile',
      props: {isOpen: true, experimental: {isFullWidthOnMobile: true}},
    },
    {
      id: 'non-modal-open',
      label: 'Non-modal, open',
      example: 'non-modal',
      props: {isOpen: true},
    },
    {
      id: 'edit-form-open',
      label: 'Edit form, open',
      example: 'edit-form',
      props: {isOpen: true},
    },
    {
      id: 'start-edge-open',
      label: 'Navigation from the start edge, open',
      example: 'start-edge',
      props: {isOpen: true},
    },
    {
      id: 'largest-padding',
      label: 'Open, largest padding',
      props: {isOpen: true, padding: 10},
    },
    {
      id: 'non-modal-start-full-width',
      label: 'Non-modal, start edge, full width on mobile',
      example: 'non-modal',
      props: {
        isOpen: true,
        side: 'start',
        experimental: {isFullWidthOnMobile: true},
      },
    },
    {
      id: 'long-label',
      label: 'Long accessibility label',
      props: {
        isOpen: true,
        label: 'Order 1042 details, shipping status, items and payment summary',
      },
    },
    {
      id: 'required-open',
      label: 'Required response, open',
      props: {isOpen: true, purpose: 'required'},
      render: drawer('Review terms', 'Updated terms', close => (
        <VStack gap={3}>
          <DrawerHeader title="Updated terms" />
          <Text>Accept the updated terms to keep using the workspace.</Text>
          <HStack gap={2} hAlign="end">
            <Button label="Decline" variant="secondary" onClick={close} />
            <Button label="Accept" variant="primary" onClick={close} />
          </HStack>
        </VStack>
      )),
    },
    {
      id: 'long-content',
      label: 'Body taller than the screen (30 rows), open',
      props: {isOpen: true},
      render: drawer('Open activity', 'Activity', close => (
        <VStack gap={2}>
          <DrawerHeader title="Activity" onOpenChange={close} />
          {Array.from({length: 30}, (_, index) => (
            <Text
              key={
                index
              }>{`Order ${1042 - index} · status changed to shipped by the warehouse team`}</Text>
          ))}
        </VStack>
      )),
    },
    {
      id: 'long-header',
      label: 'Long title and subtitle, open',
      props: {isOpen: true},
      render: drawer('Open drawer', 'Details', close => (
        <VStack gap={3}>
          <DrawerHeader
            title="Order 1042 for the Northern Sinfonia Orchestra and Choir rehearsal space"
            subtitle="Shipped in three parcels from two warehouses, with the last delivery expected next Thursday afternoon"
            onOpenChange={close}
          />
          <OrderDetails />
        </VStack>
      )),
    },
    {
      id: 'unbroken-content',
      label: 'Unbroken URL in the body, open',
      props: {isOpen: true},
      render: drawer('Open drawer', 'Details', close => (
        <VStack gap={3}>
          <DrawerHeader title="Tracking" onOpenChange={close} />
          <Text>
            https://tracking.example.com/parcels/1042/shipments/NS-2026-03-21-000184-ABCDEFGHIJ
          </Text>
        </VStack>
      )),
    },
    {
      id: 'non-latin',
      label: 'Chinese and Arabic content, open',
      props: {isOpen: true},
      render: drawer('Open drawer', 'تفاصيل', close => (
        <VStack gap={3}>
          <DrawerHeader
            title="订单详情 · تفاصيل الطلب"
            subtitle="已发货 · تم الشحن"
            onOpenChange={close}
          />
          <Text>三件商品 · ثلاثة عناصر</Text>
        </VStack>
      )),
    },
    {
      id: 'empty',
      label: 'Empty body, open, only a close button',
      props: {isOpen: true},
      render: drawer('Open drawer', 'Details', close => (
        <Button label="Close" variant="secondary" onClick={close} />
      )),
    },
  ],
});
