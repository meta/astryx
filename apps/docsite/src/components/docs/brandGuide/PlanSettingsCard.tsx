// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @input Billing choices held in local state.
 * @output A working example of a workspace plan, with no billing service.
 * @position The shared form rendered in the branding guide examples.
 */

import {useId, useState, useSyncExternalStore} from 'react';
import * as stylex from '@stylexjs/stylex';
import {Badge} from '@astryxdesign/core/Badge';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {Field, inputWrapperStyles} from '@astryxdesign/core/Field';
import {Heading} from '@astryxdesign/core/Heading';
import {HStack} from '@astryxdesign/core/HStack';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@astryxdesign/core/SegmentedControl';
import {StackItem} from '@astryxdesign/core/Stack';
import {Switch} from '@astryxdesign/core/Switch';
import {Text} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {sizeVars} from '@astryxdesign/core/theme/tokens.stylex';
import {VStack} from '@astryxdesign/core/VStack';

const styles = stylex.create({
  contact: {flexBasis: '10rem'},
  contactPreview: {
    minHeight: sizeVars['--size-element-md'],
    whiteSpace: 'nowrap',
    overflow: 'hidden',
  },
});

const sampleEmail = 'billing@example.com';
const subscribe = () => () => {};

function BillingContact({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const id = useId();
  const label = 'Billing contact';
  // Autofill extensions can insert a sibling next to an email input before
  // React attaches. Keep the sample visible but mount the editor only after
  // this field hydrates, even if the page shell is already interactive.
  const editable = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  if (!editable) {
    return (
      <Field label={label} inputID={id}>
        <output
          id={id}
          {...stylex.props(inputWrapperStyles.base, styles.contactPreview)}>
          {value}
        </output>
      </Field>
    );
  }
  return (
    <TextInput
      id={id}
      label={label}
      type="email"
      autoComplete="off"
      value={value}
      onChange={onChange}
    />
  );
}

export function PlanSettingsCard() {
  const [cadence, setCadence] = useState('annual');
  const [email, setEmail] = useState(sampleEmail);
  const [receipts, setReceipts] = useState(true);
  const [saved, setSaved] = useState(false);
  const annual = cadence === 'annual';
  const rate = annual ? 40 : 50;

  return (
    <Card width="100%" maxWidth={560}>
      <VStack gap={2}>
        <HStack gap={2} hAlign="between" vAlign="center" wrap="wrap">
          <VStack gap={0}>
            <Heading level={3}>Workspace plan</Heading>
            <Text type="supporting" color="secondary">
              ${rate} per seat per month
            </Text>
          </VStack>
          <Badge variant="info" label={annual ? 'Save 20%' : 'Monthly plan'} />
        </HStack>
        <HStack gap={3} vAlign="end" wrap="wrap">
          <StackItem size="fill" xstyle={styles.contact}>
            <BillingContact
              value={email}
              onChange={v => {
                setEmail(v);
                setSaved(false);
              }}
            />
          </StackItem>
          <SegmentedControl
            label="Billing period"
            value={cadence}
            onChange={v => {
              setCadence(v);
              setSaved(false);
            }}>
            <SegmentedControlItem value="monthly" label="Monthly" />
            <SegmentedControlItem value="annual" label="Annual" />
          </SegmentedControl>
        </HStack>
        <Banner
          status={saved ? 'success' : 'info'}
          title={
            saved
              ? 'Changes saved in this example only.'
              : `Next invoice: $${annual ? rate * 12 : rate} per seat`
          }
        />
        <HStack gap={2} hAlign="between" vAlign="center" wrap="wrap">
          <Switch
            label="Email receipts"
            value={receipts}
            onChange={v => {
              setReceipts(v);
              setSaved(false);
            }}
          />
          <HStack gap={2}>
            <Button
              variant="secondary"
              label="Reset"
              onClick={() => {
                setCadence('annual');
                setEmail(sampleEmail);
                setReceipts(true);
                setSaved(false);
              }}
            />
            <Button
              variant="primary"
              label="Save"
              onClick={() => setSaved(true)}
            />
          </HStack>
        </HStack>
      </VStack>
    </Card>
  );
}
