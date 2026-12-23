// Copyright (c) Meta Platforms, Inc. and affiliates.

import type {Meta, StoryObj} from '@storybook/react';
import {useState} from 'react';
import {SelectableCard} from '@astryxdesign/core/SelectableCard';
import {Text} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {Link} from '@astryxdesign/core/Link';
import {SelectableCardGroup} from '@astryxdesign/core/SelectableCardGroup';
import {TextInput} from '@astryxdesign/core/TextInput';
import {HStack, VStack} from '@astryxdesign/core/Layout';

const meta: Meta<typeof SelectableCard> = {
  title: 'Core/SelectableCard',
  component: SelectableCard,
  tags: ['autodocs'],
  argTypes: {
    variant: {
      control: 'select',
      options: [
        'default',
        'transparent',
        'muted',
        'blue',
        'cyan',
        'gray',
        'green',
        'orange',
        'pink',
        'purple',
        'red',
        'teal',
        'yellow',
      ],
    },
    elevation: {
      control: 'inline-radio',
      options: ['none', 'low', 'med', 'high'],
    },
  },
  parameters: {
    docs: {
      description: {
        component:
          'A card that toggles between selected and unselected states. ' +
          'Shows an accent border when selected. Manage selection state externally, ' +
          'for example in a Set. Each card is a checkbox, so it is not for single-select groups.',
      },
    },
  },
};

export default meta;
type Story = StoryObj<typeof SelectableCard>;

export const SingleSelect: Story = {
  name: 'One Selected Card',
  render: () => {
    const [selected, setSelected] = useState(new Set(['basic']));
    const plans = [
      {id: 'basic', name: 'Basic', price: '$9/mo'},
      {id: 'pro', name: 'Pro', price: '$29/mo'},
      {id: 'enterprise', name: 'Enterprise', price: '$99/mo'},
    ];

    return (
      <HStack gap={3}>
        {plans.map(plan => (
          <SelectableCard
            key={plan.id}
            label={plan.name}
            isSelected={selected.has(plan.id)}
            onChange={isNow => {
              setSelected(prev => {
                const next = new Set(prev);
                if (isNow) {
                  next.add(plan.id);
                } else {
                  next.delete(plan.id);
                }
                return next;
              });
            }}
            width={200}>
            <VStack gap={1}>
              <Text type="body" weight="bold">
                {plan.name}
              </Text>
              <Text type="supporting" color="secondary">
                {plan.price}
              </Text>
            </VStack>
          </SelectableCard>
        ))}
      </HStack>
    );
  },
  parameters: {
    docs: {
      description: {
        story:
          'One selected card beside unselected ones. Each card is a checkbox that toggles on its own, so selecting one does not deselect another, and assistive technology announces a multi-select group. For a single choice, use radio semantics instead.',
      },
    },
  },
};

export const MultiSelect: Story = {
  name: 'Multi-Select (Checkbox)',
  render: () => {
    const [selected, setSelected] = useState(new Set(['react']));
    const filters = [
      {id: 'react', name: 'React'},
      {id: 'vue', name: 'Vue'},
      {id: 'angular', name: 'Angular'},
      {id: 'svelte', name: 'Svelte'},
    ];

    return (
      <HStack gap={3}>
        {filters.map(f => (
          <SelectableCard
            key={f.id}
            label={f.name}
            isSelected={selected.has(f.id)}
            onChange={isNow => {
              setSelected(prev => {
                const next = new Set(prev);
                if (isNow) {
                  next.add(f.id);
                } else {
                  next.delete(f.id);
                }
                return next;
              });
            }}
            width={150}>
            <Text type="body" weight="bold">
              {f.name}
            </Text>
          </SelectableCard>
        ))}
      </HStack>
    );
  },
  parameters: {
    docs: {
      description: {
        story:
          'Checkbox-style selection: track selected IDs in a Set. Multiple cards can be selected simultaneously.',
      },
    },
  },
};

export const ColorVariants: Story = {
  name: 'Color Variants',
  render: () => {
    const [selected, setSelected] = useState(new Set(['blue', 'purple']));
    const variants = [
      'default',
      'muted',
      'blue',
      'cyan',
      'gray',
      'green',
      'orange',
      'pink',
      'purple',
      'red',
      'teal',
      'yellow',
    ] as const;

    return (
      <HStack gap={3} wrap="wrap">
        {variants.map(v => (
          <SelectableCard
            key={v}
            label={v}
            isSelected={selected.has(v)}
            onChange={isNow => {
              setSelected(prev => {
                const next = new Set(prev);
                if (isNow) {
                  next.add(v);
                } else {
                  next.delete(v);
                }
                return next;
              });
            }}
            variant={v}
            width={140}>
            <Text type="body" weight="bold">
              {v}
            </Text>
          </SelectableCard>
        ))}
      </HStack>
    );
  },
  parameters: {
    docs: {
      description: {
        story:
          'All color variants with selection. The accent border overlays the variant background.',
      },
    },
  },
};

/**
 * A selectable card holding a control of its own: the card rings for its
 * selection, and the Details button rings itself, so each tab stop shows one
 * focus ring.
 */
export const WithNestedButton: Story = {
  render: function WithNestedButton() {
    const [isSelected, setIsSelected] = useState(false);
    return (
      <SelectableCard
        label="Pro plan"
        isSelected={isSelected}
        onChange={setIsSelected}
        width={300}>
        <VStack gap={2}>
          <Text type="body" weight="bold">
            Pro plan
          </Text>
          <Button label="Details" variant="secondary" onClick={() => {}} />
        </VStack>
      </SelectableCard>
    );
  },
};

function NestedControls({name}: {name: string}) {
  const [note, setNote] = useState('');
  const [isGift, setIsGift] = useState(false);
  return (
    <VStack gap={2}>
      <Text type="body" weight="bold">
        {name}
      </Text>
      <Button
        label={`${name} details`}
        variant="secondary"
        onClick={() => {}}
      />
      <Link href="#terms">{`${name} terms`}</Link>
      <TextInput label={`${name} note`} value={note} onChange={setNote} />
      <CheckboxInput
        label={`${name} gift`}
        value={isGift}
        onChange={setIsGift}
      />
      <div
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        aria-label={`${name} message`}>
        Message
      </div>
    </VStack>
  );
}

export const NestedContent: Story = {
  render: function NestedContent() {
    const [isSelected, setIsSelected] = useState(false);
    const [plan, setPlan] = useState<string | null>('basic');
    return (
      <VStack gap={4}>
        <SelectableCard
          label="Standalone"
          isSelected={isSelected}
          onChange={setIsSelected}
          width={280}>
          <NestedControls name="Standalone" />
        </SelectableCard>
        <SelectableCardGroup label="Plan" value={plan} onChange={setPlan}>
          <SelectableCard value="basic" label="Basic" width={280}>
            <NestedControls name="Basic" />
          </SelectableCard>
          <SelectableCard value="pro" label="Pro" width={280}>
            <NestedControls name="Pro" />
          </SelectableCard>
        </SelectableCardGroup>
      </VStack>
    );
  },
};

export const Disabled: Story = {
  tags: ['visual-theme-matrix'],
  render: () => (
    <HStack gap={3}>
      <SelectableCard
        label="Enabled"
        isSelected={true}
        onChange={() => {}}
        width={200}>
        <Text type="body" weight="bold">
          Selected & Enabled
        </Text>
      </SelectableCard>
      <SelectableCard
        label="Disabled"
        isSelected={true}
        onChange={() => {}}
        isDisabled
        width={200}>
        <Text type="body" weight="bold">
          Selected & Disabled
        </Text>
      </SelectableCard>
      <SelectableCard
        label="Disabled unselected"
        isSelected={false}
        onChange={() => {}}
        isDisabled
        width={200}>
        <Text type="body" weight="bold">
          Unselected & Disabled
        </Text>
      </SelectableCard>
    </HStack>
  ),
  parameters: {
    docs: {
      description: {
        story:
          '`isDisabled` suppresses toggle and hover; the control remains focusable and exposes aria-disabled. Accent border remains visible on disabled+selected cards.',
      },
    },
  },
};

function useSelectedSet(initial: string[]) {
  const [selected, setSelected] = useState(new Set(initial));
  const toggle = (id: string, isNow: boolean) => {
    setSelected(prev => {
      const next = new Set(prev);
      if (isNow) {
        next.add(id);
      } else {
        next.delete(id);
      }
      return next;
    });
  };
  return [selected, toggle] as const;
}

export const LongText: Story = {
  name: 'Long Text',
  tags: ['visual-baseline'],
  render: () => {
    const [selected, toggle] = useSelectedSet(['support']);
    const options = [
      {
        id: 'support',
        name: 'Priority support with a dedicated onboarding specialist',
        description:
          'Replies within one business hour, a named contact for your team, and a guided setup call for every new workspace you add this year.',
      },
      {
        id: 'export',
        name: 'Nightly export to workspacearchive7f3c9a1e2b4d6c8e0f',
        description:
          'Writes every project to the archive above. The name is one unbroken word, so it breaks across lines.',
      },
    ];

    return (
      <HStack gap={3}>
        {options.map(option => (
          <SelectableCard
            key={option.id}
            label={option.name}
            isSelected={selected.has(option.id)}
            onChange={isNow => toggle(option.id, isNow)}
            width={260}>
            <VStack gap={1}>
              <Text type="body" weight="bold">
                {option.name}
              </Text>
              <Text type="supporting" color="secondary">
                {option.description}
              </Text>
            </VStack>
          </SelectableCard>
        ))}
      </HStack>
    );
  },
  parameters: {
    docs: {
      description: {
        story:
          'Long labels and descriptions wrap inside the card, and the selection ring stays on the card edge. An unbroken word breaks across lines instead of overflowing the card.',
      },
    },
  },
};

export const NarrowWidth: Story = {
  name: 'Narrow Width',
  tags: ['visual-baseline'],
  render: () => {
    const [selected, toggle] = useSelectedSet(['yearly']);
    const options = [
      {id: 'monthly', name: 'Monthly', description: 'Billed every month'},
      {id: 'yearly', name: 'Yearly', description: 'Billed once a year'},
    ];

    return (
      <VStack gap={2}>
        {options.map(option => (
          <SelectableCard
            key={option.id}
            label={option.name}
            isSelected={selected.has(option.id)}
            onChange={isNow => toggle(option.id, isNow)}
            width={120}>
            <VStack gap={1}>
              <Text type="body" weight="bold">
                {option.name}
              </Text>
              <Text type="supporting" color="secondary">
                {option.description}
              </Text>
            </VStack>
          </SelectableCard>
        ))}
      </VStack>
    );
  },
  parameters: {
    docs: {
      description: {
        story:
          'Cards at a narrow width, as in a side panel: text wraps to more lines, and the ring and padding keep their size.',
      },
    },
  },
};

export const ReadOnlyNestedControls: Story = {
  name: 'Read-only controls inside',
  render: () => {
    const [isSelected, setIsSelected] = useState(false);
    return (
      <SelectableCard
        label="Workspace"
        isSelected={isSelected}
        onChange={setIsSelected}
        width={320}>
        <VStack gap={2}>
          <Text type="body" weight="bold">
            Workspace
          </Text>
          <CheckboxInput label="Pinned" value isReadOnly onChange={() => {}} />
          <input
            aria-label="Plan code"
            aria-readonly="true"
            readOnly
            value="PRO"
          />
        </VStack>
      </SelectableCard>
    );
  },
  parameters: {
    docs: {
      description: {
        story:
          'A read-only checkbox and a read-only text field inside a card keep their own presses: pressing them does not select the card.',
      },
    },
  },
};
