// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file StatusFieldFocusA11y.stories.tsx
 * @input Every Core field that applies the shared status focus styles, each
 *   with an error status shown as a tooltip button and a clear button where it
 *   has one, in its popover, bottom-sheet and native presentations
 * @output Fixtures for the Chromium check that only a status field's editor
 *   draws the field's focus paint; excluded from the visual matrix
 * @position Browser fixtures for the status field focus paint in
 *   `privateAttributes/focusOwner`
 */

import type {ReactElement} from 'react';
import type {Meta, StoryObj} from '@storybook/react';
import {ComplexSelector} from '@astryxdesign/core/ComplexSelector';
import {DateInput} from '@astryxdesign/core/DateInput';
import {DateRangeInput} from '@astryxdesign/core/DateRangeInput';
import {
  DateTimeInput,
  type ISODateTimeString,
} from '@astryxdesign/core/DateTimeInput';
import {FileInput} from '@astryxdesign/core/FileInput';
import {InputGroup} from '@astryxdesign/core/InputGroup';
import {MultiSelector} from '@astryxdesign/core/MultiSelector';
import {NumberInput} from '@astryxdesign/core/NumberInput';
import {
  PowerSearch,
  type PowerSearchConfig,
} from '@astryxdesign/core/PowerSearch';
import {Selector} from '@astryxdesign/core/Selector';
import {defineTheme, Theme} from '@astryxdesign/core/theme';
import {TextArea} from '@astryxdesign/core/TextArea';
import {TextInput} from '@astryxdesign/core/TextInput';
import {TimeInput, type ISOTimeString} from '@astryxdesign/core/TimeInput';
import {Tokenizer} from '@astryxdesign/core/Tokenizer';
import {RichTextEditor, RichTextEditorToolbar} from '@astryxdesign/richtext';
import {Typeahead, createStaticSource} from '@astryxdesign/core/Typeahead';

const meta = {
  title: 'A11y/StatusFieldFocus',
  tags: ['no-visual', '!autodocs'],
  parameters: {layout: 'padded'},
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const status = {type: 'error', message: 'Check this value'} as const;
const noop = () => {};
const source = createStaticSource([{id: 'a', label: 'Apple'}]);
const config: PowerSearchConfig = {
  name: 'Issues',
  fields: [
    {
      key: 'status',
      label: 'Status',
      operators: [
        {
          key: 'is',
          label: 'is',
          value: {type: 'enum', values: [{value: 'open', label: 'Open'}]},
        },
      ],
    },
  ],
};

const boxTheme = defineTheme({
  name: 'field-box-focus',
  components: {
    'field-box': {
      base: {
        borderColor: 'rgb(138, 90, 0)',
        boxShadow: 'inset 0 2px 5px rgb(90, 50, 0)',
      },
      'status:error': {borderColor: 'rgb(192, 0, 0)'},
    },
  },
});

const borderlessTheme = defineTheme({
  name: 'field-box-borderless',
  components: {'field-box': {base: {borderWidth: '0'}}},
});

const everyPropertyTheme = defineTheme({
  name: 'field-box-every-property',
  components: {
    'field-box': {
      base: {
        backgroundColor: 'rgb(255, 248, 230)',
        borderColor: 'rgb(138, 90, 0)',
        borderStyle: 'dotted',
        borderWidth: '3px',
        borderRadius: '14px',
        boxShadow: 'rgb(90, 50, 0) 0px 2px 5px 0px inset',
      },
    },
  },
});

const statusProps = {status, statusVariant: 'tooltip'} as const;
const FILTER = {
  field: 'status',
  operator: 'is',
  value: {type: 'enum', value: 'open'},
} as const;

/** Each field, by the name the browser check reports. */
const STATUS_FIELDS: Record<string, ReactElement> = {
  TextInput: (
    <TextInput
      label="Name"
      value="Ada"
      onChange={noop}
      hasClear
      {...statusProps}
    />
  ),
  TextArea: (
    <TextArea label="Notes" value="Ada" onChange={noop} {...statusProps} />
  ),
  NumberInput: (
    <NumberInput
      label="Count"
      value={1}
      onChange={noop}
      hasClear
      {...statusProps}
    />
  ),
  Typeahead: (
    <Typeahead
      label="Fruit"
      value={null}
      onChange={noop}
      searchSource={source}
      hasClear
      {...statusProps}
    />
  ),
  'Typeahead with value': (
    <Typeahead
      label="Fruit"
      value={{id: 'a', label: 'Apple'}}
      onChange={noop}
      searchSource={source}
      hasClear
      {...statusProps}
    />
  ),
  Selector: (
    <Selector
      label="Size"
      options={['Small', 'Large']}
      value="Small"
      onChange={noop}
      hasClear
      {...statusProps}
    />
  ),
  MultiSelector: (
    <MultiSelector
      label="Sizes"
      options={['Small', 'Large']}
      value={['Small', 'Large']}
      onChange={noop}
      hasClear
      {...statusProps}
    />
  ),
  'Tokenizer with a field in endContent': (
    <Tokenizer
      label="Fruits"
      value={[{id: 'a', label: 'Apple'}]}
      onChange={noop}
      searchSource={source}
      endContent={
        <Selector
          label="Match"
          isLabelHidden
          size="sm"
          options={['Any', 'All']}
          value="Any"
          onChange={noop}
        />
      }
      {...statusProps}
    />
  ),
  'RichTextEditor with toolbar': (
    <RichTextEditor
      label="Notes"
      toolbar={<RichTextEditorToolbar />}
      {...statusProps}
    />
  ),
  'Tokenizer collapsed': (
    <Tokenizer
      label="Fruits"
      value={[
        {id: 'a', label: 'Apple'},
        {id: 'b', label: 'Banana'},
        {id: 'c', label: 'Cherry'},
      ]}
      onChange={noop}
      searchSource={source}
      tokenOverflowBehavior="unfocusedLayer"
      {...statusProps}
    />
  ),
  Tokenizer: (
    <Tokenizer
      label="Fruits"
      value={[{id: 'a', label: 'Apple'}]}
      onChange={noop}
      searchSource={source}
      hasClear
      {...statusProps}
    />
  ),
  'Tokenizer sheet': (
    <Tokenizer
      label="Fruits"
      value={[{id: 'a', label: 'Apple'}]}
      onChange={noop}
      searchSource={source}
      presentation="bottom-sheet"
      {...statusProps}
    />
  ),
  PowerSearch: (
    <PowerSearch
      label="Search"
      config={config}
      filters={[]}
      onChange={noop}
      {...statusProps}
    />
  ),
  'PowerSearch collapsed': (
    <PowerSearch
      label="Search"
      config={config}
      filters={[FILTER, FILTER]}
      onChange={noop}
      tokenOverflowBehavior="unfocusedLayer"
      {...statusProps}
    />
  ),
  'PowerSearch sheet': (
    <PowerSearch
      label="Search"
      config={config}
      filters={[]}
      onChange={noop}
      presentation="bottom-sheet"
      {...statusProps}
    />
  ),
  DateInput: (
    <DateInput
      label="Date"
      value="2026-12-21"
      onChange={noop}
      presentation="popover"
      hasClear
      {...statusProps}
    />
  ),
  'DateInput sheet': (
    <DateInput
      label="Date"
      value="2026-12-21"
      onChange={noop}
      presentation="bottom-sheet"
      hasClear
      {...statusProps}
    />
  ),
  'DateInput native': (
    <DateInput
      label="Date"
      value="2026-12-21"
      onChange={noop}
      presentation="native"
      hasClear
      {...statusProps}
    />
  ),
  DateRangeInput: (
    <DateRangeInput
      label="Stay"
      value={{start: '2026-12-21', end: '2026-12-24'}}
      onChange={noop}
      hasClear
      {...statusProps}
    />
  ),
  DateTimeInput: (
    <DateTimeInput
      label="Meeting"
      value={'2026-12-21T10:30' as ISODateTimeString}
      onChange={noop}
      presentation="popover"
      hasClear
      status={status}
    />
  ),
  'DateTimeInput sheet': (
    <DateTimeInput
      label="Meeting"
      value={'2026-12-21T10:30' as ISODateTimeString}
      onChange={noop}
      presentation="bottom-sheet"
      hasClear
      status={status}
    />
  ),
  'DateTimeInput native': (
    <DateTimeInput
      label="Meeting"
      value={'2026-12-21T10:30' as ISODateTimeString}
      onChange={noop}
      presentation="native"
      hasClear
      status={status}
    />
  ),
  TimeInput: (
    <TimeInput
      label="Start"
      value={'10:30' as ISOTimeString}
      onChange={noop}
      presentation="popover"
      hasClear
      {...statusProps}
    />
  ),
  'TimeInput sheet': (
    <TimeInput
      label="Start"
      value={'10:30' as ISOTimeString}
      onChange={noop}
      presentation="bottom-sheet"
      hasClear
      {...statusProps}
    />
  ),
  'TimeInput native': (
    <TimeInput
      label="Start"
      value={'10:30' as ISOTimeString}
      onChange={noop}
      presentation="native"
      hasClear
      {...statusProps}
    />
  ),
};

export const AllStatusFields: Story = {
  render: () => (
    <div style={{display: 'grid', gap: 24, maxWidth: 480}}>
      {Object.entries(STATUS_FIELDS).map(([name, field]) => (
        <div key={name} data-testid={`status-field:${name}`}>
          {field}
        </div>
      ))}
    </div>
  ),
};

/** The fields under a theme that sets a border and a shadow on every box. */
export const ThemedStatusFields: Story = {
  render: (...args) => (
    <Theme theme={boxTheme}>{AllStatusFields.render?.(...args)}</Theme>
  ),
};

/** The fields under a theme that removes the border of every box. */
export const BorderlessStatusFields: Story = {
  render: (...args) => (
    <Theme theme={borderlessTheme}>{AllStatusFields.render?.(...args)}</Theme>
  ),
};

/** Boxes without a status, under the theme that removes the border. */
export const BorderlessBoxes: Story = {
  render: () => (
    <Theme theme={borderlessTheme}>
      <div style={{display: 'grid', gap: 24, maxWidth: 480}}>
        <div data-testid="status-field:TextInput">
          <TextInput label="Name" value="Ada" onChange={noop} />
        </div>
        <div data-testid="status-field:Selector">
          <Selector
            label="Fruit"
            options={['Apple', 'Pear']}
            value="Apple"
            onChange={noop}
          />
        </div>
        <div data-testid="status-field:FileInput">
          <FileInput label="File" value={null} onChange={noop} />
        </div>
        <div data-testid="status-field:FileInput dropzone">
          <FileInput
            label="File"
            mode="dropzone"
            value={null}
            onChange={noop}
          />
        </div>
      </div>
    </Theme>
  ),
};

const PLAIN_MEMBERS: Record<string, ReactElement> = {
  TextInput: <TextInput label="Name" value="Ada" onChange={noop} />,
  NumberInput: <NumberInput label="Count" value={1} onChange={noop} />,
  DateInput: <DateInput label="Day" onChange={noop} />,
  DateRangeInput: <DateRangeInput label="Days" value={null} onChange={noop} />,
  DateTimeInput: <DateTimeInput label="When" onChange={noop} />,
  TimeInput: <TimeInput label="Start" onChange={noop} />,
  Selector: (
    <Selector
      label="Fruit"
      options={['Apple', 'Pear']}
      value="Apple"
      onChange={noop}
    />
  ),
  MultiSelector: (
    <MultiSelector
      label="Fruits"
      options={['Apple', 'Pear']}
      value={['Apple']}
      onChange={noop}
    />
  ),
  Typeahead: (
    <Typeahead
      label="Fruit"
      searchSource={source}
      value={null}
      onChange={noop}
    />
  ),
  Tokenizer: (
    <Tokenizer
      label="Fruits"
      searchSource={source}
      value={[{id: 'a', label: 'Apple'}]}
      onChange={noop}
    />
  ),
};

const PLAIN_BOXES: Record<string, ReactElement> = {
  ...PLAIN_MEMBERS,
  TextArea: <TextArea label="Notes" value="Ada" onChange={noop} />,
  FileInput: <FileInput label="File" value={null} onChange={noop} />,
  'FileInput dropzone': (
    <FileInput label="File" mode="dropzone" value={null} onChange={noop} />
  ),
  ComplexSelector: (
    <ComplexSelector label="Fruit" value="Apple" onChange={noop}>
      {() => <p>Pick</p>}
    </ComplexSelector>
  ),
};

/** Every box under a theme that sets each property `field-box` guarantees. */
export const EveryProperty: Story = {
  render: () => (
    <Theme theme={everyPropertyTheme}>
      <div style={{display: 'grid', gap: 24, maxWidth: 480}}>
        {[
          ...Object.entries(STATUS_FIELDS),
          ...Object.entries(PLAIN_BOXES).map(
            ([name, field]) => [`plain ${name}`, field] as const,
          ),
          ...Object.entries(PLAIN_MEMBERS).map(
            ([name, field]) =>
              [
                `grouped ${name}`,
                <InputGroup key={name} label="Group">
                  {field}
                </InputGroup>,
              ] as const,
          ),
        ].map(([name, field]) => (
          <div key={name} data-testid={`status-field:${name}`}>
            {field}
          </div>
        ))}
      </div>
    </Theme>
  ),
};
