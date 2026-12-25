// Copyright (c) Meta Platforms, Inc. and affiliates.

/* eslint-disable @typescript-eslint/no-explicit-any */
import {useState} from 'react';
import type {Meta, StoryObj} from '@storybook/react';
import {Slider} from '@astryxdesign/core/Slider';
import {Button} from '@astryxdesign/core/Button';
import {TextInput} from '@astryxdesign/core/TextInput';
import {Popover} from '@astryxdesign/core/Popover';

const meta: Meta<typeof Slider> = {
  title: 'Core/Slider',
  component: Slider,
  tags: ['autodocs'],
  argTypes: {
    label: {
      control: 'text',
      description: 'Label text (required)',
    },
    isLabelHidden: {
      control: 'boolean',
      description:
        'Visually hide the label (still accessible to screen readers)',
    },
    isDisabled: {
      control: 'boolean',
      description: 'Whether the slider is disabled',
    },
    disabledMessage: {
      control: 'text',
      description:
        'Explains why the slider is disabled. With isDisabled, shows a tooltip on hover and keyboard focus and describes the thumb. A disabled thumb stays focusable with aria-disabled either way, and value changes stay blocked. Use this instead of wrapping a disabled Slider in Tooltip.',
    },
    min: {
      control: 'number',
      description: 'Minimum value',
    },
    max: {
      control: 'number',
      description: 'Maximum value',
    },
    step: {
      control: 'number',
      description: 'Step increment',
    },
    orientation: {
      control: 'select',
      options: ['horizontal', 'vertical'],
      description: 'Slider orientation',
    },
    valueDisplay: {
      control: 'select',
      options: ['tooltip', 'text', 'none'],
      description: 'How the value is displayed',
    },
  },
};

export default meta;
type Story = StoryObj<typeof Slider>;

export const Default: Story = {
  render: args => {
    const [value, setValue] = useState(50);
    return <Slider {...(args as any)} value={value} onChange={setValue} />;
  },
  args: {
    label: 'Volume',
  },
};

export const Range: Story = {
  render: args => {
    const [value, setValue] = useState<[number, number]>([20, 80]);
    return <Slider {...(args as any)} value={value} onChange={setValue} />;
  },
  args: {
    label: 'Price range',
  },
};

export const WithMarks: Story = {
  render: args => {
    const [value, setValue] = useState(50);
    return <Slider {...(args as any)} value={value} onChange={setValue} />;
  },
  args: {
    label: 'Volume',
    marks: [
      {value: 0, label: '0'},
      {value: 25, label: '25'},
      {value: 50, label: '50'},
      {value: 75, label: '75'},
      {value: 100, label: '100'},
    ],
  },
};

export const CustomStep: Story = {
  render: args => {
    const [value, setValue] = useState(50);
    return (
      <Slider
        {...(args as any)}
        value={value}
        onChange={setValue}
        valueDisplay="text"
      />
    );
  },
  args: {
    label: 'Quantity',
    min: 0,
    max: 100,
    step: 10,
  },
};

export const TextValueWidths: Story = {
  render: () => {
    const [range, setRange] = useState<[number, number]>([20, 80]);
    const [rating, setRating] = useState(3);
    const [opacity, setOpacity] = useState(0.5);
    const [blend, setBlend] = useState(0.4);
    return (
      <div style={{display: 'flex', flexDirection: 'column', gap: 24}}>
        <Slider
          label="Price range"
          min={0}
          max={1000}
          step={10}
          value={range}
          onChange={setRange}
          valueDisplay="text"
        />
        <Slider
          label="Blend"
          min={0}
          max={0.8}
          step={0.1}
          value={blend}
          onChange={setBlend}
          valueDisplay="text"
        />
        <Slider
          label="Opacity"
          min={0}
          max={1}
          step={0.1}
          value={opacity}
          onChange={setOpacity}
          valueDisplay="text"
        />
        <Slider
          label="Rating"
          min={1}
          max={5}
          value={rating}
          onChange={setRating}
          valueDisplay="text"
          formatValue={value =>
            ['Bad', 'Not good', 'Okay', 'Good', 'Great'][value - 1] ?? ''
          }
        />
      </div>
    );
  },
  name: 'Text Value Widths',
};

export const WithFormatValue: Story = {
  render: args => {
    const [value, setValue] = useState(72);
    return (
      <Slider
        {...(args as any)}
        value={value}
        onChange={setValue}
        valueDisplay="text"
      />
    );
  },
  args: {
    label: 'Temperature',
    min: 60,
    max: 90,
    step: 1,
    formatValue: (v: number) => `${v}°F`,
  },
};

export const Disabled: Story = {
  render: args => {
    return <Slider {...(args as any)} />;
  },
  args: {
    label: 'Volume',
    value: 50,
    isDisabled: true,
  },
};

export const DisabledWithTextValue: Story = {
  tags: ['visual-theme-matrix'],
  render: args => <Slider {...(args as any)} />,
  args: {
    label: 'Volume',
    value: 50,
    valueDisplay: 'text',
    isDisabled: true,
  },
};

export const VerticalOrientation: Story = {
  render: args => {
    const [value, setValue] = useState(50);
    return (
      <div style={{height: 200}}>
        <Slider {...(args as any)} value={value} onChange={setValue} />
      </div>
    );
  },
  args: {
    label: 'Volume',
    orientation: 'vertical',
  },
};

export const WithStatus: Story = {
  render: () => {
    const [value1, setValue1] = useState(95);
    const [value2, setValue2] = useState(50);
    const [value3, setValue3] = useState(75);
    return (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '24px',
          maxWidth: '400px',
        }}>
        <Slider
          label="CPU Usage"
          value={value1}
          onChange={setValue1}
          status={{type: 'error', message: 'CPU usage is critically high'}}
        />
        <Slider
          label="Memory"
          value={value2}
          onChange={setValue2}
          status={{type: 'warning', message: 'Memory usage is moderate'}}
        />
        <Slider
          label="Disk"
          value={value3}
          onChange={setValue3}
          status={{type: 'success', message: 'Disk usage is healthy'}}
        />
      </div>
    );
  },
};

export const AllVariations: Story = {
  render: () => {
    const [v1, setV1] = useState(50);
    const [v2, setV2] = useState<[number, number]>([20, 80]);
    const [v3, setV3] = useState(30);
    const [v4, setV4] = useState(72);
    return (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '32px',
          maxWidth: '400px',
        }}>
        <Slider label="Default slider" value={v1} onChange={setV1} />
        <Slider label="Range slider" value={v2} onChange={setV2} />
        <Slider
          label="With marks"
          value={v3}
          onChange={setV3}
          marks={[
            {value: 0, label: '0%'},
            {value: 50, label: '50%'},
            {value: 100, label: '100%'},
          ]}
        />
        <Slider
          label="With text display"
          value={v4}
          onChange={setV4}
          formatValue={v => `${v}°F`}
          valueDisplay="text"
          min={60}
          max={90}
        />
        <Slider label="Disabled" value={50} isDisabled />
        <Slider
          label="No value display"
          value={v1}
          onChange={setV1}
          valueDisplay="none"
        />
      </div>
    );
  },
};

// Disabled with an explanation tooltip. Hover or keyboard-focus the thumb to see
// why it's disabled — the reason is announced to assistive tech via
// aria-describedby, and the thumb stays focusable (value changes are still
// blocked). Use disabledMessage instead of wrapping a disabled Slider in
// Tooltip: disabled controls swallow the pointer events a Tooltip wrapper needs.
export const DisabledWithMessage: Story = {
  render: args => {
    return <Slider {...(args as any)} />;
  },
  args: {
    label: 'Volume',
    value: 50,
    isDisabled: true,
    disabledMessage: 'Volume is locked while sharing your screen',
  },
};

export const PressedState: Story = {
  name: 'Pressed state',
  parameters: {
    docs: {
      description: {
        story:
          "Press and drag to paint the system's `--color-overlay-pressed` layer on only the thumb being dragged. The disabled example remains visually unchanged and its value cannot move.",
      },
    },
  },
  render: () => {
    const [value, setValue] = useState(40);
    const [range, setRange] = useState<[number, number]>([20, 80]);
    return (
      <div style={{display: 'flex', flexDirection: 'column', gap: 24}}>
        <Slider
          label="Volume — press and drag"
          value={value}
          onChange={setValue}
        />
        <Slider
          label="Price range — only the dragged thumb presses"
          value={range}
          onChange={setRange}
        />
        <Slider
          label="Unavailable — no pressed state"
          value={60}
          onChange={() => {}}
          isDisabled
        />
      </div>
    );
  },
};

export const TouchTracking: Story = {
  name: 'Touch tracking',
  parameters: {
    docs: {
      description: {
        story:
          'Under a finger only the thumb takes a drag, through a touch target larger than it; a swipe from the track scrolls the page, and a tap on the track sets the value when the finger lifts. The value follows the finger’s travel past a 10 px start threshold, so the thumb never jumps to the finger, and a release coasts on before `onChangeEnd` reports the value.',
      },
    },
  },
  render: args => {
    const [value, setValue] = useState(30);
    const [range, setRange] = useState<[number, number]>([40, 40]);
    const [ends, setEnds] = useState<string[]>([]);
    const logEnd = (label: string) => (next: number | [number, number]) =>
      setEnds(previous => [
        ...previous.slice(-4),
        `${label} ${Array.isArray(next) ? next.join('–') : next}`,
      ]);
    return (
      <div style={{display: 'flex', flexDirection: 'column', gap: 24}}>
        <Slider
          label="Brightness"
          value={value}
          onChange={setValue}
          onChangeEnd={logEnd('Brightness')}
          valueDisplay="text"
          max={args.max == null ? undefined : Number(args.max)}
        />
        <Slider
          label="Hours"
          value={range}
          onChange={setRange}
          onChangeEnd={logEnd('Hours')}
          valueDisplay="text"
        />
        <output data-testid="slider-change-end" aria-live="polite">
          {ends.length === 0 ? 'No change committed yet' : ends.join(', ')}
        </output>
      </div>
    );
  },
};

export const InScrollingList: Story = {
  name: 'In a scrolling list',
  parameters: {
    docs: {
      description: {
        story:
          'Sliders in a scrolling list: a vertical swipe that starts on a thumb scrolls the list, a horizontal one drags the thumb, and inside the scroller the thumb lifts only after the content touch delay.',
      },
    },
  },
  render: () => {
    const [values, setValues] = useState(() =>
      Array.from({length: 12}, (_, index) => (index * 37) % 100),
    );
    return (
      <div
        data-testid="slider-list"
        style={{
          height: 360,
          overflowY: 'auto',
          display: 'flex',
          flexDirection: 'column',
          gap: 20,
          padding: 16,
        }}>
        {values.map((value, index) => (
          <Slider
            key={index}
            label={`Channel ${index + 1}`}
            value={value}
            onChange={(next: number) =>
              setValues(previous =>
                previous.map((current, i) => (i === index ? next : current)),
              )
            }
          />
        ))}
      </div>
    );
  },
};

export const InARow: Story = {
  name: 'In a row',
  parameters: {
    docs: {
      description: {
        story:
          'A Slider beside a TextInput and a Button in a row that sizes its items to their content. The Slider takes the same default width as the TextInput, not the width of its label.',
      },
    },
  },
  render: () => {
    const [value, setValue] = useState(40);
    const [name, setName] = useState('');
    return (
      <div
        data-testid="slider-row"
        style={{display: 'flex', alignItems: 'flex-end', gap: 12, width: 800}}>
        <Slider label="Volume" value={value} onChange={setValue} />
        <TextInput label="Name" value={name} onChange={setName} />
        <Button label="Apply" />
      </div>
    );
  },
};

export const InASidebar: Story = {
  name: 'In a sidebar',
  parameters: {
    docs: {
      description: {
        story:
          'A Slider in a 160px sidebar that may shrink but never grows beside the main column. The sidebar keeps its width: a Slider sets no minimum width.',
      },
    },
  },
  render: () => {
    const [value, setValue] = useState(40);
    return (
      <div style={{display: 'flex', width: 600}}>
        <aside data-testid="slider-sidebar" style={{flex: '0 1 160px'}}>
          <Slider label="Volume" value={value} onChange={setValue} />
        </aside>
        <main style={{flex: '1 1 auto', padding: 12}}>Main column</main>
      </div>
    );
  },
};

export const InAPopover: Story = {
  name: 'In a popover',
  parameters: {
    docs: {
      description: {
        story:
          'A Slider in a Popover that sizes to its content, beside a TextInput. The track takes the default width of the text field.',
      },
    },
  },
  render: () => {
    const [isOpen, setIsOpen] = useState(true);
    const [value, setValue] = useState(40);
    const [name, setName] = useState('');
    return (
      <div style={{display: 'flex', gap: 16, alignItems: 'flex-start'}}>
        <Popover
          isOpen={isOpen}
          onOpenChange={setIsOpen}
          placement="below"
          alignment="start"
          label="Volume"
          data-testid="slider-popover"
          content={<Slider label="Volume" value={value} onChange={setValue} />}>
          <Button label="Volume" />
        </Popover>
        <div data-testid="slider-popover-reference">
          <TextInput label="Name" value={name} onChange={setName} />
        </div>
      </div>
    );
  },
};
