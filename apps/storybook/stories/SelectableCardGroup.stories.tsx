// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {Meta, StoryObj} from '@storybook/react';
import {useState} from 'react';
import {Badge} from '@astryxdesign/core/Badge';
import {CheckboxIndicator, RadioIndicator} from '@astryxdesign/core/Indicator';
import {Text} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {VStack} from '@astryxdesign/core/Layout';
import {
  SelectableCard,
  SelectableCardIndicatorState,
  type SelectableCardIndicatorDetails,
  type SelectableCardIndicatorProps,
} from '@astryxdesign/core/SelectableCard';
import {SelectableCardGroup} from '@astryxdesign/core/SelectableCardGroup';

const meta: Meta<typeof SelectableCardGroup> = {
  title: 'Core/SelectableCardGroup',
  component: SelectableCardGroup,
  tags: ['autodocs'],
  parameters: {
    docs: {
      description: {
        component:
          'A set of selectable cards with the semantics of its selection. One choice is a radio group (one tab stop, arrow keys, "2 of 3" spoken); several are a group of checkboxes.',
      },
    },
  },
};

export default meta;
type Story = StoryObj<typeof SelectableCardGroup>;

const PLANS = [
  {id: 'basic', name: 'Basic', price: '$9/mo'},
  {id: 'pro', name: 'Pro', price: '$29/mo'},
  {id: 'team', name: 'Team', price: '$99/mo'},
];

function PlanContent({name, price}: {name: string; price: string}) {
  return (
    <VStack gap={1}>
      <Text type="body" weight="bold">
        {name}
      </Text>
      <Text type="supporting" color="secondary">
        {price}
      </Text>
    </VStack>
  );
}

export const SingleChoice: Story = {
  name: 'Single choice (radio group)',
  render: () => {
    const [plan, setPlan] = useState<string | null>('basic');
    return (
      <SelectableCardGroup
        label="Plan"
        description="Billed monthly"
        value={plan}
        onChange={setPlan}>
        {PLANS.map(p => (
          <SelectableCard key={p.id} value={p.id} label={p.name} width={160}>
            <PlanContent name={p.name} price={p.price} />
          </SelectableCard>
        ))}
      </SelectableCardGroup>
    );
  },
};

export const SingleClearable: Story = {
  name: 'Single choice, clearable',
  render: () => {
    const [plan, setPlan] = useState<string | null>('basic');
    return (
      <SelectableCardGroup
        label="Plan"
        description="Press the chosen plan again to clear it"
        type="singleClearable"
        value={plan}
        onChange={setPlan}>
        {PLANS.map(p => (
          <SelectableCard key={p.id} value={p.id} label={p.name} width={160}>
            <PlanContent name={p.name} price={p.price} />
          </SelectableCard>
        ))}
      </SelectableCardGroup>
    );
  },
};

/**
 * A number badge that becomes the card's radio while the card is hovered,
 * focused or chosen. The badge is decorative: each radio keeps its name.
 */
function numberThenIndicator(
  {state}: SelectableCardIndicatorProps,
  {defaultIndicator}: SelectableCardIndicatorDetails,
) {
  return (
    <SelectableCardIndicatorState>
      {({isFocused, isHovered, index}) =>
        state === 'checked' || isFocused || isHovered ? (
          defaultIndicator
        ) : (
          <Badge label={String((index ?? 0) + 1)} variant="neutral" />
        )
      }
    </SelectableCardIndicatorState>
  );
}

export const NumberedIndicator: Story = {
  name: 'Numbered indicator',
  render: () => {
    const [plan, setPlan] = useState<string | null>(null);
    return (
      <SelectableCardGroup
        label="Plan"
        orientation="vertical"
        value={plan}
        onChange={setPlan}>
        {PLANS.map(p => (
          <SelectableCard
            key={p.id}
            value={p.id}
            label={p.name}
            maxWidth={320}
            renderIndicator={numberThenIndicator}>
            <PlanContent name={p.name} price={p.price} />
          </SelectableCard>
        ))}
      </SelectableCardGroup>
    );
  },
};

/**
 * Core's own radio and checkbox indicators, passed straight through: the
 * card's indicator props are the props they take.
 */
export const CoreIndicators: Story = {
  name: 'Core indicators through renderIndicator',
  render: () => {
    const [plan, setPlan] = useState<string | null>('pro');
    const [addOns, setAddOns] = useState<string[]>(['basic']);
    return (
      <VStack gap={6}>
        <SelectableCardGroup label="Plan" value={plan} onChange={setPlan}>
          {PLANS.map(p => (
            <SelectableCard
              key={p.id}
              value={p.id}
              label={p.name}
              width={160}
              renderIndicator={props => <RadioIndicator {...props} />}>
              <PlanContent name={p.name} price={p.price} />
            </SelectableCard>
          ))}
        </SelectableCardGroup>
        <SelectableCardGroup
          label="Add-ons"
          type="multiple"
          value={addOns}
          onChange={setAddOns}>
          {PLANS.map(p => (
            <SelectableCard
              key={p.id}
              value={p.id}
              label={p.name}
              width={160}
              renderIndicator={props => <CheckboxIndicator {...props} />}>
              <PlanContent name={p.name} price={p.price} />
            </SelectableCard>
          ))}
        </SelectableCardGroup>
      </VStack>
    );
  },
};

export const SomethingElse: Story = {
  name: 'Something else (labelField)',
  render: () => {
    const [queue, setQueue] = useState<string | null>(null);
    const [other, setOther] = useState('');
    return (
      <SelectableCardGroup
        label="Which queue should the ingest service use?"
        orientation="vertical"
        value={queue}
        onChange={setQueue}>
        <SelectableCard value="kafka" label="Kafka" maxWidth={360}>
          <Text type="body">Kafka</Text>
        </SelectableCard>
        <SelectableCard value="sqs" label="SQS" maxWidth={360}>
          <Text type="body">SQS</Text>
        </SelectableCard>
        <SelectableCard
          value="other"
          label="Something else"
          maxWidth={360}
          labelField={
            <TextInput
              label="Something else"
              htmlName="queueOther"
              value={other}
              onChange={setOther}
            />
          }
        />
      </SelectableCardGroup>
    );
  },
};

export const SomethingElseWithDetails: Story = {
  name: 'Something else with details (labelField)',
  render: () => {
    const [queue, setQueue] = useState<string | null>(null);
    const [other, setOther] = useState('');
    return (
      <SelectableCardGroup
        label="Which queue should the ingest service use?"
        orientation="vertical"
        value={queue}
        onChange={setQueue}>
        <SelectableCard value="kafka" label="Kafka" maxWidth={360}>
          <Text type="body">Kafka</Text>
        </SelectableCard>
        <SelectableCard
          value="other"
          label="Something else"
          maxWidth={360}
          labelField={
            <TextInput
              label="Something else"
              htmlName="queueOther"
              value={other}
              onChange={setOther}
            />
          }>
          <Text type="supporting" color="secondary">
            Name a queue your team runs.
          </Text>
        </SelectableCard>
      </SelectableCardGroup>
    );
  },
};

/** A labelField at each field size: its text stays on the label line. */
export const SomethingElseSizes: Story = {
  name: 'Something else sizes (labelField)',
  render: () => {
    const [values, setValues] = useState<Record<string, string | null>>({});
    const [texts, setTexts] = useState<Record<string, string>>({});
    return (
      <VStack gap={6}>
        {(['sm', 'md', 'lg'] as const).map(size => (
          <SelectableCardGroup
            key={size}
            label={`Queue (${size} field)`}
            orientation="vertical"
            value={values[size] ?? null}
            onChange={value => setValues(prev => ({...prev, [size]: value}))}>
            <SelectableCard value="kafka" label="Kafka" maxWidth={360}>
              <Text type="body">Kafka</Text>
            </SelectableCard>
            <SelectableCard
              value="other"
              label="Something else"
              maxWidth={360}
              labelField={
                <TextInput
                  label="Something else"
                  size={size}
                  value={texts[size] ?? ''}
                  onChange={text => setTexts(prev => ({...prev, [size]: text}))}
                />
              }
            />
          </SelectableCardGroup>
        ))}
      </VStack>
    );
  },
};

export const MultipleChoice: Story = {
  name: 'Multiple choice (checkboxes)',
  render: () => {
    const [addOns, setAddOns] = useState<string[]>(['pro']);
    return (
      <SelectableCardGroup
        label="Add-ons"
        type="multiple"
        value={addOns}
        onChange={setAddOns}>
        {PLANS.map(p => (
          <SelectableCard key={p.id} value={p.id} label={p.name} width={160}>
            <PlanContent name={p.name} price={p.price} />
          </SelectableCard>
        ))}
      </SelectableCardGroup>
    );
  },
};

export const Vertical: Story = {
  render: () => {
    const [plan, setPlan] = useState<string | null>(null);
    return (
      <SelectableCardGroup
        label="Plan"
        orientation="vertical"
        value={plan}
        onChange={setPlan}>
        {PLANS.map(p => (
          <SelectableCard key={p.id} value={p.id} label={p.name} maxWidth={320}>
            <PlanContent name={p.name} price={p.price} />
          </SelectableCard>
        ))}
      </SelectableCardGroup>
    );
  },
};

export const Disabled: Story = {
  render: () => (
    <SelectableCardGroup
      label="Plan"
      value="pro"
      isDisabled
      onChange={() => {}}>
      {PLANS.map(p => (
        <SelectableCard key={p.id} value={p.id} label={p.name} width={160}>
          <PlanContent name={p.name} price={p.price} />
        </SelectableCard>
      ))}
    </SelectableCardGroup>
  ),
};

export const TwoFormsSharedName: Story = {
  name: 'Two forms, one htmlName',
  render: () => {
    const [first, setFirst] = useState<string | null>('pro');
    const [second, setSecond] = useState<string | null>('team');
    return (
      <VStack gap={4}>
        <form aria-label="First subscription">
          <SelectableCardGroup
            label="First plan"
            htmlName="plan"
            value={first}
            onChange={setFirst}>
            {PLANS.map(p => (
              <SelectableCard
                key={p.id}
                value={p.id}
                label={`First ${p.name}`}
                width={160}>
                <PlanContent name={p.name} price={p.price} />
              </SelectableCard>
            ))}
          </SelectableCardGroup>
        </form>
        <form aria-label="Second subscription">
          <SelectableCardGroup
            label="Second plan"
            htmlName="plan"
            value={second}
            onChange={setSecond}>
            {PLANS.map(p => (
              <SelectableCard
                key={p.id}
                value={p.id}
                label={`Second ${p.name}`}
                width={160}>
                <PlanContent name={p.name} price={p.price} />
              </SelectableCard>
            ))}
          </SelectableCardGroup>
        </form>
      </VStack>
    );
  },
  parameters: {
    docs: {
      description: {
        story:
          'Two single-choice groups in separate forms that share an htmlName stay separate radio groups, and each form submits its own choice.',
      },
    },
  },
};
