// Copyright (c) Meta Platforms, Inc. and affiliates.

import {useState} from 'react';
import type {Meta, StoryObj} from '@storybook/react';
import {Link} from '@astryxdesign/core/Link';
import {Token, type TokenColor} from '@astryxdesign/core/Token';

const meta: Meta<typeof Token> = {
  title: 'Core/Token',
  component: Token,
  tags: ['autodocs'],
  argTypes: {
    color: {
      control: 'select',
      options: [
        'default',
        'red',
        'orange',
        'yellow',
        'green',
        'teal',
        'cyan',
        'blue',
        'purple',
        'pink',
        'gray',
      ],
      description: 'Color variant',
    },
    size: {
      control: 'radio',
      options: ['sm', 'md', 'lg'],
      description: 'Token size',
    },
    label: {
      control: 'text',
      description: 'Token label text',
    },
    isDisabled: {
      control: 'boolean',
      description: 'Whether the token is disabled',
    },
    isLabelHidden: {
      control: 'boolean',
      description: 'Visually hide the label',
    },
  },
};

export default meta;
type Story = StoryObj<typeof Token>;

export const Default: Story = {
  args: {
    label: 'Token',
  },
};

/**
 * Caller text that holds only weak and neutral characters, or that mixes a
 * Latin word into right-to-left text. `MixedDirectionText.a11y.chromium.spec.ts`
 * reads its character order under RTL and LTR.
 */
const MIXED_DIRECTION_TEXTS = [
  'https://',
  '.com',
  '+3',
  '@alice',
  'iPhone جديد',
  'example.com موقع',
];

export const MixedDirection: Story = {
  render: () => (
    <div style={{display: 'flex', gap: '8px', alignItems: 'center'}}>
      {MIXED_DIRECTION_TEXTS.map(text => (
        <Token key={text} label={text} />
      ))}
    </div>
  ),
};

const allColors: TokenColor[] = [
  'default',
  'red',
  'orange',
  'yellow',
  'green',
  'teal',
  'cyan',
  'blue',
  'purple',
  'pink',
  'gray',
];

export const Colors: Story = {
  render: () => (
    <div style={{display: 'flex', gap: '8px', flexWrap: 'wrap'}}>
      {allColors.map(color => (
        <Token key={color} label={color} color={color} />
      ))}
    </div>
  ),
};

export const WithIcon: Story = {
  render: () => (
    <div style={{display: 'flex', gap: '8px', alignItems: 'center'}}>
      <Token
        label="Star"
        icon={
          <svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor">
            <path d="M6 0l1.8 3.6L12 4.2 8.9 7.1l.7 4.1L6 9.2 2.4 11.2l.7-4.1L0 4.2l4.2-.6z" />
          </svg>
        }
      />
      <Token
        label="Info"
        color="blue"
        icon={
          <svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor">
            <circle
              cx="6"
              cy="6"
              r="5"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
            />
            <text
              x="6"
              y="9"
              textAnchor="middle"
              fontSize="8"
              fill="currentColor">
              i
            </text>
          </svg>
        }
      />
    </div>
  ),
};

export const WithRemove: Story = {
  render: () => (
    <div style={{display: 'flex', gap: '8px', alignItems: 'center'}}>
      <Token label="Removable" onRemove={() => alert('Removed!')} />
      <Token label="Red tag" color="red" onRemove={() => alert('Removed!')} />
      <Token label="Blue tag" color="blue" onRemove={() => alert('Removed!')} />
    </div>
  ),
};

/**
 * The same value shown on several rows: each remove button takes its own
 * accessible name with `removeButtonLabel`, so a screen reader announces which
 * row the button clears instead of "Remove Morning" each time.
 */
export const RepeatedLabelsWithRemove: Story = {
  render: () => (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'flex-start',
        gap: '8px',
      }}>
      {['Monday', 'Tuesday', 'Wednesday'].map(day => (
        <Token
          key={day}
          label="Morning"
          removeButtonLabel={`Remove Morning from ${day}`}
          onRemove={() => {}}
        />
      ))}
    </div>
  ),
};

export const Clickable: Story = {
  render: () => (
    <div style={{display: 'flex', gap: '8px', alignItems: 'center'}}>
      <Token label="Click me" onClick={() => alert('Clicked!')} />
      <Token
        label="Green action"
        color="green"
        onClick={() => alert('Clicked!')}
      />
    </div>
  ),
};

/**
 * A token with its own action and a remove button: each of the two tab stops
 * shows one focus ring, the token's around the token and the remove button's
 * around the X.
 */
export const ClickableWithRemove: Story = {
  render: () => (
    <div style={{display: 'flex', gap: '8px', alignItems: 'center'}}>
      <Token label="Design" onClick={() => {}} onRemove={() => {}} />
      <Token label="Docs" href="#" onRemove={() => {}} />
    </div>
  ),
};

export const AsLink: Story = {
  render: () => (
    <div style={{display: 'flex', gap: '8px', alignItems: 'center'}}>
      <Token label="Link token" href="#" />
      <Token label="Purple link" color="purple" href="#" />
    </div>
  ),
};

export const WithEndContent: Story = {
  render: () => (
    <div style={{display: 'flex', gap: '8px', alignItems: 'center'}}>
      <Token
        label="Count"
        endContent={
          <span
            style={{
              fontSize: '10px',
              opacity: 0.7,
              marginInlineStart: '2px',
            }}>
            (3)
          </span>
        }
      />
      <Token
        label="Status"
        color="green"
        endContent={
          <span
            style={{
              width: '6px',
              height: '6px',
              borderRadius: '50%',
              backgroundColor: 'currentColor',
              marginInlineStart: '2px',
            }}
          />
        }
      />
    </div>
  ),
};

export const Disabled: Story = {
  render: () => (
    <div style={{display: 'flex', gap: '8px', alignItems: 'center'}}>
      <Token label="Disabled" isDisabled />
      <Token
        label="Disabled click"
        onClick={() => alert('Should not fire')}
        isDisabled
      />
      <Token
        label="Disabled remove"
        onRemove={() => alert('Should not fire')}
        isDisabled
      />
      <Token label="Disabled link" href="#" isDisabled />
    </div>
  ),
};

export const SizeVariants: Story = {
  render: () => (
    <div style={{display: 'flex', flexDirection: 'column', gap: 16}}>
      <div>
        <h4 style={{margin: '0 0 8px'}}>Small (20px)</h4>
        <div style={{display: 'flex', gap: '8px', alignItems: 'center'}}>
          <Token label="Small" size="sm" />
          <Token label="Removable" size="sm" onRemove={() => {}} />
          <Token label="Clickable" size="sm" onClick={() => {}} />
        </div>
      </div>
      <div>
        <h4 style={{margin: '0 0 8px'}}>Medium (24px, default)</h4>
        <div style={{display: 'flex', gap: '8px', alignItems: 'center'}}>
          <Token label="Medium" size="md" />
          <Token label="Removable" size="md" onRemove={() => {}} />
          <Token label="Clickable" size="md" onClick={() => {}} />
        </div>
      </div>
      <div>
        <h4 style={{margin: '0 0 8px'}}>Large (28px)</h4>
        <div style={{display: 'flex', gap: '8px', alignItems: 'center'}}>
          <Token label="Large" size="lg" />
          <Token label="Removable" size="lg" onRemove={() => {}} />
          <Token label="Clickable" size="lg" onClick={() => {}} />
        </div>
      </div>
    </div>
  ),
};

export const AllVariations: Story = {
  render: () => (
    <div style={{display: 'flex', flexDirection: 'column', gap: '16px'}}>
      <div>
        <h4 style={{margin: '0 0 8px'}}>Display only</h4>
        <div style={{display: 'flex', gap: '8px', flexWrap: 'wrap'}}>
          {allColors.map(color => (
            <Token key={color} label={color} color={color} />
          ))}
        </div>
      </div>
      <div>
        <h4 style={{margin: '0 0 8px'}}>With remove</h4>
        <div style={{display: 'flex', gap: '8px', flexWrap: 'wrap'}}>
          {allColors.map(color => (
            <Token
              key={color}
              label={color}
              color={color}
              onRemove={() => {}}
            />
          ))}
        </div>
      </div>
      <div>
        <h4 style={{margin: '0 0 8px'}}>Clickable</h4>
        <div style={{display: 'flex', gap: '8px', flexWrap: 'wrap'}}>
          {allColors.map(color => (
            <Token key={color} label={color} color={color} onClick={() => {}} />
          ))}
        </div>
      </div>
      <div>
        <h4 style={{margin: '0 0 8px'}}>Disabled</h4>
        <div style={{display: 'flex', gap: '8px', flexWrap: 'wrap'}}>
          {allColors.map(color => (
            <Token key={color} label={color} color={color} isDisabled />
          ))}
        </div>
      </div>
    </div>
  ),
};

function RemovableRow({
  label,
  value,
  isClickable = false,
  href,
}: {
  label: string;
  value: string;
  isClickable?: boolean;
  href?: string;
}) {
  const [isRemoved, setIsRemoved] = useState(false);
  if (isRemoved) {
    return <p>Removed {label}</p>;
  }
  return (
    <Token
      label={label}
      onClick={isClickable ? () => {} : undefined}
      href={href}
      endContent={<span style={{fontWeight: 700}}>{value}</span>}
      onRemove={() => setIsRemoved(true)}
    />
  );
}

/** Clickable tokens with the same label, told apart by `aria-label`. */
export const RepeatedLabels: Story = {
  render: () => (
    <div style={{display: 'flex', gap: '8px'}}>
      <Token
        label="Invoice"
        aria-label="Invoice for Project A"
        onClick={() => {}}
        onRemove={() => {}}
      />
      <Token
        label="Invoice"
        aria-label="Invoice for Project B"
        onClick={() => {}}
      />
    </div>
  ),
};

/**
 * Long end content in a narrow space: the value shrinks with the label, so
 * the Remove button stays inside the token at any text size.
 */
export const LongEndContentInNarrowSpace: Story = {
  render: () => (
    <div
      style={{
        width: '200px',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'flex-start',
        gap: '8px',
      }}>
      <RemovableRow label="Static range:" value="Dec 30, 2024 – Jan 2, 2025" />
      <RemovableRow
        label="Clickable range:"
        value="Dec 30, 2024 – Jan 2, 2025"
        isClickable
      />
      <RemovableRow
        label="Link range:"
        value="Dec 30, 2024 – Jan 2, 2025"
        href="#link-range"
      />
      <Token
        label="With a control:"
        endContent={
          <Link label="Range details" onClick={() => {}}>
            i
          </Link>
        }
        onRemove={() => {}}
      />
    </div>
  ),
};
