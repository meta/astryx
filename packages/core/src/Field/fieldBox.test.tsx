// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file fieldBox.test.tsx
 * @input Every input field and PowerSearch, rendered in each
 *   presentation; themes built with defineTheme()
 * @output Tests that every painted input box carries `astryx-field-box` with
 *   its size and status, that other controls do not, and that an input's own
 *   theme rule follows the shared one
 */

import {render} from '@testing-library/react';
import type {ReactElement} from 'react';
import {beforeAll, describe, expect, it, vi} from 'vitest';
import {ChatComposer} from '../Chat';
import {ComplexSelector} from '../ComplexSelector';
import {DateInput} from '../DateInput';
import {DateRangeInput} from '../DateRangeInput';
import {DateTimeInput} from '../DateTimeInput';
import {FileInput} from '../FileInput';
import {InputGroup, InputGroupText} from '../InputGroup';
import {MultiSelector} from '../MultiSelector';
import {NumberInput} from '../NumberInput';
import {PowerSearch} from '../PowerSearch';
import {SelectableCard} from '../SelectableCard';
import {SelectableCardGroup} from '../SelectableCardGroup';
import {Selector} from '../Selector';
import {TextArea} from '../TextArea';
import {TextInput} from '../TextInput';
import {defineTheme} from '../theme/defineTheme';
import {generateThemeCSS} from '../theme/generateThemeRules';
import {TimeInput} from '../TimeInput';
import {Tokenizer} from '../Tokenizer';
import {createStaticSource, Typeahead} from '../Typeahead';

beforeAll(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  Element.prototype.scrollTo = vi.fn();
});

const noop = () => {};
const source = createStaticSource([{id: 'a', label: 'Apple'}]);
const options = ['Apple', 'Pear'];
const shared = {
  label: 'Field',
  size: 'lg',
  status: {type: 'error', message: 'Wrong'},
} as const;

const date = {...shared, onChange: noop} as const;
const list = {...shared, options, onChange: noop} as const;
const multi = {...list, value: [] as string[]};
const complex = {
  ...shared,
  value: 'Apple',
  onChange: noop,
};
const pick = () => <p>Pick</p>;
const tokens = {...shared, searchSource: source, value: [], onChange: noop};
const search = {
  ...shared,
  config: {name: 'Search', fields: []},
  filters: [],
  onChange: noop,
};

const BOXES: [name: string, target: string, box: () => ReactElement][] = [
  [
    'TextInput',
    'text-input',
    () => <TextInput {...shared} value="" onChange={noop} />,
  ],
  [
    'TextArea',
    'text-area',
    () => <TextArea {...shared} value="" onChange={noop} />,
  ],
  [
    'NumberInput',
    'number-input',
    () => <NumberInput {...shared} value={1} onChange={noop} />,
  ],
  [
    'FileInput',
    'file-input',
    () => <FileInput {...shared} value={null} onChange={noop} />,
  ],
  [
    'FileInput dropzone',
    'file-input',
    () => (
      <FileInput {...shared} mode="dropzone" value={null} onChange={noop} />
    ),
  ],
  [
    'Typeahead',
    'typeahead',
    () => (
      <Typeahead
        {...shared}
        searchSource={source}
        value={null}
        onChange={noop}
      />
    ),
  ],
  [
    'DateRangeInput',
    'date-range-input',
    () => <DateRangeInput {...date} value={null} />,
  ],
  [
    'ComplexSelector',
    'complex-selector',
    () => <ComplexSelector {...complex}>{pick}</ComplexSelector>,
  ],
  ...(['popover', 'bottom-sheet', 'native'] as const).flatMap(
    presentation =>
      [
        [
          `DateInput ${presentation}`,
          'date-input',
          () => <DateInput {...date} presentation={presentation} />,
        ],
        [
          `TimeInput ${presentation}`,
          'time-input',
          () => <TimeInput {...date} presentation={presentation} />,
        ],
      ] as [string, string, () => ReactElement][],
  ),
  ...(['popover', 'bottom-sheet'] as const).flatMap(
    presentation =>
      [
        [
          `Selector ${presentation}`,
          'selector',
          () => <Selector {...list} presentation={presentation} />,
        ],
        [
          `MultiSelector ${presentation}`,
          'multi-selector',
          () => <MultiSelector {...multi} presentation={presentation} />,
        ],
        [
          `Tokenizer ${presentation}`,
          'tokenizer',
          () => <Tokenizer {...tokens} presentation={presentation} />,
        ],
        [
          `PowerSearch ${presentation}`,
          presentation === 'popover' ? 'tokenizer' : 'field-box',
          () => <PowerSearch {...search} presentation={presentation} />,
        ],
      ] as [string, string, () => ReactElement][],
  ),
];

const boxes = (container: HTMLElement) => [
  ...container.querySelectorAll<HTMLElement>('.astryx-field-box'),
];

describe('the field-box target', () => {
  it.each(BOXES)(
    '%s carries it on its box, with size and status',
    (_name, target, box) => {
      const {container} = render(box());
      const found = boxes(container);
      expect(found).toHaveLength(1);
      expect(found[0]).toHaveClass(`astryx-${target}`);
      expect(found[0]).toHaveAttribute('data-size', 'lg');
      expect(found[0]).toHaveAttribute('data-status', 'error');
    },
  );

  it.each(['popover', 'bottom-sheet', 'native'] as const)(
    'sits on both DateTimeInput %s segments, not on their row',
    presentation => {
      const {container} = render(
        <DateTimeInput {...date} presentation={presentation} />,
      );
      const found = boxes(container);
      expect(found).toEqual([
        container.querySelector('.astryx-date-time-input-date-segment'),
        container.querySelector('.astryx-date-time-input-time-segment'),
      ]);
      for (const segment of found) {
        expect(segment).toHaveAttribute('data-size', 'lg');
        expect(segment).toHaveAttribute('data-status', 'error');
      }
    },
  );

  it('sits on a grouped input, and on neither the row nor its text', () => {
    const {container} = render(
      <InputGroup label="Price">
        <InputGroupText>$</InputGroupText>
        <NumberInput label="Amount" value={1} onChange={noop} />
      </InputGroup>,
    );
    expect(boxes(container)).toEqual([
      container.querySelector('.astryx-number-input'),
    ]);
  });

  it.each(['secondary', 'ghost'] as const)(
    'leaves out the %s selector triggers',
    variant => {
      const {container} = render(
        <>
          <Selector {...list} variant={variant} />
          <MultiSelector {...multi} variant={variant} />
          <ComplexSelector {...complex} variant={variant}>
            {pick}
          </ComplexSelector>
        </>,
      );
      expect(
        container.querySelectorAll(
          '.astryx-selector, .astryx-multi-selector, .astryx-complex-selector',
        ),
      ).toHaveLength(3);
      expect(boxes(container)).toEqual([]);
    },
  );

  it('leaves out a trigger the caller renders', () => {
    const {container} = render(
      <Selector
        {...list}
        renderTrigger={props => (
          <button type="button" {...props}>
            Pick
          </button>
        )}
      />,
    );
    expect(boxes(container)).toEqual([]);
  });

  it.each([
    ['TextInput', () => <TextInput label="Other" value="" onChange={noop} />],
    ['TextArea', () => <TextArea label="Other" value="" onChange={noop} />],
  ])('leaves out a %s inside a labelField', (_name, field) => {
    const {container} = render(
      <SelectableCardGroup label="Queue" value="other" onChange={noop}>
        <SelectableCard value="other" label="Other" labelField={field()} />
      </SelectableCardGroup>,
    );
    expect(
      container.querySelector('.astryx-text-input, .astryx-text-area'),
    ).not.toBeNull();
    expect(boxes(container)).toEqual([]);
  });

  it('leaves out ChatComposer', () => {
    const {container} = render(<ChatComposer onSubmit={noop} />);
    expect(boxes(container)).toEqual([]);
  });
});

describe('field-box rule order', () => {
  const own = {base: {backgroundColor: 'red'}};
  const box = {
    base: {backgroundColor: 'blue'},
    'status:error': {backgroundColor: 'pink'},
  };
  const order = (theme: ReturnType<typeof defineTheme>) => {
    const css = generateThemeCSS(theme).component;
    return ['.astryx-field-box', '.astryx-text-input'].map(selector =>
      css.indexOf(selector),
    );
  };

  it.each([
    ['listed first', {'field-box': box, 'text-input': own}],
    ['listed last', {'text-input': own, 'field-box': box}],
  ])("comes before an input's own rule when %s", (_name, components) => {
    const [shared, input] = order(defineTheme({name: 'a', components}));
    expect(shared).toBeGreaterThan(-1);
    expect(input).toBeGreaterThan(shared);
  });

  it('comes before the own rule of an extended theme', () => {
    const base = defineTheme({name: 'a', components: {'text-input': own}});
    const [shared, input] = order(
      defineTheme({name: 'b', extends: base, components: {'field-box': box}}),
    );
    expect(shared).toBeGreaterThan(-1);
    expect(input).toBeGreaterThan(shared);
  });
});

describe('field-box rule order across blocks', () => {
  const own = {'text-input': {base: {backgroundColor: 'red'}}};

  it("puts a shared color-mode rule before an input's own resting rule", () => {
    const css = generateThemeCSS(
      defineTheme({
        name: 'a',
        components: {
          ...own,
          'field-box': {base: {'@dark': {backgroundColor: 'blue'}}},
        },
      }),
    ).component;
    expect(css).toContain('background-color: blue');
    expect(css.indexOf('background-color: red')).toBeGreaterThan(
      css.lastIndexOf('background-color: blue'),
    );
  });

  it("puts an adaptation's shared rule after an input's own root rule", () => {
    const css = generateThemeCSS(
      defineTheme({
        name: 'a',
        components: own,
        adaptations: {
          rules: [
            {
              when: {width: {below: 'sm'}},
              value: {
                components: {'field-box': {base: {backgroundColor: 'blue'}}},
              },
            },
          ],
        },
      }),
    ).component;
    expect(css.indexOf('background-color: red')).toBeGreaterThan(-1);
    expect(css.indexOf('background-color: blue')).toBeGreaterThan(
      css.indexOf('background-color: red'),
    );
  });
});

describe('field-box focus paint', () => {
  const css = generateThemeCSS(
    defineTheme({
      name: 'a',
      components: {
        'field-box': {
          base: {
            borderColor: 'red',
            boxShadow: 'none',
            borderWidth: '2px',
            ':hover': {boxShadow: '0 0 1px red'},
            ':focus-within': {borderColor: 'green'},
          },
          'status:error': {borderColor: 'pink'},
        },
        'text-input': {base: {borderColor: 'blue'}},
      },
    }),
  ).component;

  it.each([
    'border-color: var(--_field-focus-border, red)',
    'border-color: var(--_field-focus-border, pink)',
    'box-shadow: var(--_field-focus-ring, none)',
    'box-shadow: var(--_field-focus-ring, 0 0 1px red)',
    'border-color: var(--_field-focus-border, green)',
  ])('puts it over the shared rule: %s', declaration => {
    expect(css).toContain(declaration);
  });

  it.each(['border-width: 2px', 'border-color: blue'])(
    "leaves other properties and an input's own rule as written: %s",
    declaration => {
      expect(css).toContain(declaration);
    },
  );
});
