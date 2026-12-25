// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Input controls audit (docs/research/input-controls-audit-2026-11-06.md), the alignment and platform defects: what the
 * test renderer sees (flattened layout styles, child order, props). Pixels are checked by the capture script outside
 * the repository, not here.
 */
import React from 'react';
import {Platform} from 'react-native';
import {act} from 'react-test-renderer';
import type {ReactTestInstance} from 'react-test-renderer';
import {
  flattenedStyle,
  renderWithTheme,
  themedElement,
} from '../../../test/render';
import {findAllByRole, pointWithMouse} from '../../../test/tree';
import {Calendar} from '../../Calendar/Calendar';
import {DateInput} from '../../DateInput/DateInput';
import {DateRangeInput} from '../../DateRangeInput/DateRangeInput';
import {DateTimeInput} from '../../DateTimeInput/DateTimeInput';
import {NumberInput} from '../../NumberInput/NumberInput';
import {Slider} from '../../Slider/Slider';
import {Switch} from '../../Switch/Switch';
import {AstryxCapabilitiesProvider} from '../../platform/capabilities/context';
import {TextArea} from '../../TextArea/TextArea';
import {TextInput} from '../../TextInput/TextInput';
import {TimeInput} from '../../TimeInput/TimeInput';

function withOS<T>(os: 'ios' | 'android', run: () => T): T {
  const original = Platform.OS;
  Object.defineProperty(Platform, 'OS', {value: os, configurable: true});
  try {
    return run();
  } finally {
    Object.defineProperty(Platform, 'OS', {
      value: original,
      configurable: true,
    });
  }
}

const textInputs = (root: ReactTestInstance) =>
  root.findAll(node => (node.type as unknown) === 'TextInput');
const hosts = (root: ReactTestInstance) =>
  root.findAll(node => typeof node.type === 'string');
const button = (root: ReactTestInstance, label: RegExp) => {
  const hit = findAllByRole(root, 'button').find(node =>
    label.test(String(node.props.accessibilityLabel)),
  );
  if (!hit) {
    throw new Error(`no button ${String(label)}`);
  }
  return hit;
};
const noop = () => undefined;
/** The typed field (a mouse or trackpad seen on the field): the date family's touch field holds no TextInput. */
const typed = (
  element: React.ReactElement,
  options?: Parameters<typeof renderWithTheme>[1],
) => {
  const tree = renderWithTheme(element, options);
  pointWithMouse(tree.root);
  return tree;
};
const PHYSICAL_EDGES = [
  'left',
  'right',
  'marginLeft',
  'marginRight',
  'paddingLeft',
  'paddingRight',
  'borderLeftWidth',
  'borderRightWidth',
];

describe('D1: single-line inputs carry no lineHeight on iOS', () => {
  const singleLine: Array<[string, React.ReactElement]> = [
    [
      'DateInput',
      <DateInput key="d" label="Due" value="2026-03-21" onChange={noop} />,
    ],
    [
      'TimeInput',
      <TimeInput key="t" label="At" value="08:00" onChange={noop} />,
    ],
    [
      'TextInput',
      <TextInput key="x" label="Name" value="Ada" onChange={noop} />,
    ],
    [
      'NumberInput',
      <NumberInput key="n" label="Size" value={50} onChange={noop} />,
    ],
  ];

  it.each(singleLine)(
    '%s: no lineHeight on iOS, the body leading on Android',
    (_name, element) => {
      withOS('ios', () => {
        const [input] = textInputs(typed(element).root);
        expect(flattenedStyle(input!).lineHeight).toBeUndefined();
        expect(flattenedStyle(input!).fontSize).toBeGreaterThan(0);
      });
      withOS('android', () => {
        const [input] = textInputs(typed(element).root);
        expect(flattenedStyle(input!).lineHeight).toBeGreaterThan(0);
      });
    },
  );

  it('TextArea (multiline, UITextView) keeps the body leading on iOS', () => {
    withOS('ios', () => {
      const [input] = textInputs(
        renderWithTheme(<TextArea label="Notes" value="Hi" onChange={noop} />)
          .root,
      );
      expect(flattenedStyle(input!).lineHeight).toBeGreaterThan(0);
    });
  });
});

describe('D2/D4/D5/D8: the date toggle is a leading bare glyph, centred in the box', () => {
  it('DateInput typed field: the toggle precedes the text field and has no size of its own (16 pt glyph, hit slop to the floor)', () => {
    const tree = typed(
      <DateInput label="Due" value="2026-03-21" onChange={noop} size="sm" />,
    );
    const toggle = button(tree.root, /^Choose date/);
    const order = hosts(tree.root);
    expect(order.indexOf(toggle)).toBeLessThan(
      order.indexOf(textInputs(tree.root)[0]!),
    );
    const style = flattenedStyle(toggle);
    expect(style.minHeight).toBeUndefined();
    expect(style.minWidth).toBeUndefined();
    expect(style.alignSelf).toBeUndefined();
    expect(style.padding ?? 0).toBe(0);
    act(() =>
      toggle.props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 16, height: 16}},
      }),
    );
    expect(button(tree.root, /^Choose date/).props.hitSlop).toEqual({
      top: 14,
      bottom: 14,
      left: 14,
      right: 14,
    });
  });

  it('DateInput on touch: the glyph leads the words inside the one press target', () => {
    const tree = renderWithTheme(
      <DateInput label="Due" value="2026-03-21" onChange={noop} />,
    );
    expect(textInputs(tree.root)).toHaveLength(0);
    const trigger = findAllByRole(tree.root, 'button').find(
      node => node.props.accessibilityLabel === 'Due',
    )!;
    const children = hosts(trigger).filter(node => node !== trigger);
    const glyph = children.findIndex(
      node => node.props.accessibilityElementsHidden === true,
    );
    const words = children.findIndex(node => (node.type as unknown) === 'Text');
    expect(glyph).toBeGreaterThanOrEqual(0);
    expect(glyph).toBeLessThan(words);
  });

  it('DateTimeInput: the calendar and the clock both lead their segments', () => {
    const tree = typed(
      <DateTimeInput label="Starts" value="2026-03-21T08:00" onChange={noop} />,
    );
    const order = hosts(tree.root);
    const [dateField, timeField] = textInputs(tree.root);
    expect(order.indexOf(button(tree.root, /^Choose date/))).toBeLessThan(
      order.indexOf(dateField!),
    );
    const clock = order.find(
      node =>
        node.props.accessibilityElementsHidden === true &&
        order.indexOf(node) > order.indexOf(dateField!),
    );
    expect(order.indexOf(clock!)).toBeLessThan(order.indexOf(timeField!));
  });

  it('DateRangeInput: the glyph leads the range words', () => {
    const tree = renderWithTheme(
      <DateRangeInput
        label="Stay"
        value={{start: '2026-03-10', end: '2026-03-14'}}
        onChange={noop}
      />,
    );
    const trigger = findAllByRole(tree.root, 'button').find(
      node => node.props.accessibilityLabel === 'Stay',
    )!;
    const children = hosts(trigger).filter(node => node !== trigger);
    const glyph = children.findIndex(
      node => node.props.accessibilityElementsHidden === true,
    );
    const words = children.findIndex(node => (node.type as unknown) === 'Text');
    expect(glyph).toBeGreaterThanOrEqual(0);
    expect(glyph).toBeLessThan(words);
  });

  it('InputClearButton is the bare glyph too: no square, no pull-back margin', () => {
    const tree = renderWithTheme(
      <DateInput
        label="Due"
        value="2026-03-21"
        onChange={noop}
        hasClear
        size="sm"
      />,
    );
    const clear = button(tree.root, /^Clear/);
    expect(flattenedStyle(clear).minHeight).toBeUndefined();
    expect(flattenedStyle(clear.parent!).marginEnd).toBeUndefined();
  });

  it('RTL (typed field): the box uses logical edges only, so the leading toggle mirrors with the row', () => {
    const tree = typed(
      <DateInput label="Due" value="2026-03-21" onChange={noop} hasClear />,
      {strings: {locale: 'ar'}},
    );
    for (const node of hosts(tree.root)) {
      const style = flattenedStyle(node);
      for (const edge of PHYSICAL_EDGES) {
        expect([node.type, edge, style[edge]]).toEqual([
          node.type,
          edge,
          undefined,
        ]);
      }
    }
    const order = hosts(tree.root);
    expect(order.indexOf(button(tree.root, /Due/))).toBeLessThan(
      order.indexOf(textInputs(tree.root)[0]!),
    );
  });
});

describe('D2/D3/C3: Calendar header and a single month', () => {
  it('month arrows sit in their own wrapper, which the centred 44 pt header row centres (no top pinning in the header)', () => {
    const tree = renderWithTheme(
      <Calendar value="2026-03-21" onChange={noop} />,
    );
    for (const label of [/^Previous/, /^Next/]) {
      const arrow = button(tree.root, label);
      const parents: ReactTestInstance[] = [];
      for (let node = arrow.parent; node; node = node.parent) {
        if (typeof node.type === 'string') {
          parents.push(node);
        }
      }
      const [wrapper, header] = parents;
      expect(flattenedStyle(wrapper!).flexShrink).toBe(0);
      expect(flattenedStyle(header!)).toMatchObject({
        flexDirection: 'row',
        alignItems: 'center',
      });
      // The arrow keeps its square (a row Stack context would have zeroed its minWidth).
      expect(
        Math.max(
          ...[arrow, ...hosts(arrow)].map(node =>
            Number(flattenedStyle(node).minHeight ?? 0),
          ),
        ),
      ).toBeGreaterThan(16);
    }
  });

  it('one month may shrink: its columns keep only the day disc’s floor; a narrow day takes vertical hit slop only, never into its neighbours', () => {
    const tree = renderWithTheme(
      <Calendar value="2026-03-21" onChange={noop} />,
    );
    const month = hosts(tree.root).find(
      node => flattenedStyle(node).flexBasis === 7 * 44,
    )!;
    expect(flattenedStyle(month)).toMatchObject({flexShrink: 1});
    const day = button(tree.root, /March 21/);
    const floor = Number(flattenedStyle(day).minWidth);
    // The month never collapses below its columns (a parent that sizes to its content measures it from them).
    expect(flattenedStyle(month).minWidth).toBe(7 * floor);
    expect(floor).toBeGreaterThan(0);
    expect(floor * 7).toBeLessThan(7 * 44);
    expect(flattenedStyle(day).minHeight).toBeGreaterThanOrEqual(44);
    act(() =>
      day.props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 40, height: 44}},
      }),
    );
    // A full-height but narrow day: no horizontal slop (the days touch, so it would overlap the next day's target).
    expect(button(tree.root, /March 21/).props.hitSlop).toEqual({
      top: 0,
      bottom: 0,
      left: 0,
      right: 0,
    });
    // A day shorter than the floor (were the row squeezed) still grows its target vertically, never sideways.
    act(() =>
      button(tree.root, /March 21/).props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 36, height: 40}},
      }),
    );
    expect(button(tree.root, /March 21/).props.hitSlop).toEqual({
      top: 2,
      bottom: 2,
      left: 0,
      right: 0,
    });
  });

  it('two months keep the floor (they wrap below each other on a phone) and centre each title with a spacer as wide as an arrow', () => {
    const tree = renderWithTheme(
      <Calendar value="2026-03-21" onChange={noop} numberOfMonths={2} />,
    );
    expect(flattenedStyle(button(tree.root, /March 21/)).minWidth).toBe(44);
    const arrow = button(tree.root, /^Previous/);
    const arrowWidth = Math.max(
      ...[arrow, ...hosts(arrow)].map(node =>
        Number(flattenedStyle(node).minWidth ?? 0),
      ),
    );
    expect(arrowWidth).toBeGreaterThan(0);
    const spacers = hosts(tree.root).filter(node => {
      const style = flattenedStyle(node);
      return (
        style.width === arrowWidth &&
        (node.props.children === undefined || node.props.children === null)
      );
    });
    expect(spacers.length).toBe(2);
  });
});

describe('DT4: DateTimeInput side by side', () => {
  it('the segment row stretches its cells (equal heights) when at least 400 dp wide', () => {
    const tree = renderWithTheme(
      <DateTimeInput label="Starts" value="2026-03-21T08:00" onChange={noop} />,
    );
    const row = tree.root.findAll(
      node =>
        typeof node.type === 'string' &&
        typeof node.props.onLayout === 'function' &&
        flattenedStyle(node).flexDirection !== undefined,
    )[0]!;
    act(() =>
      row.props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 500, height: 40}},
      }),
    );
    const after = tree.root.findAll(
      node =>
        typeof node.type === 'string' &&
        typeof node.props.onLayout === 'function' &&
        flattenedStyle(node).flexDirection === 'row',
    )[0]!;
    expect(flattenedStyle(after).alignItems).toBe('stretch');
  });
});

describe('D6/D7: NumberInput keyboard', () => {
  it('a Done key on every pad (returnKeyType done), and onEnter fires on submit', () => {
    const onEnter = jest.fn();
    const tree = renderWithTheme(
      <NumberInput label="Size" value={5} onChange={noop} onEnter={onEnter} />,
    );
    const [input] = textInputs(tree.root);
    expect(input!.props.returnKeyType).toBe('done');
    act(() => input!.props.onSubmitEditing({nativeEvent: {text: '5'}}));
    expect(onEnter).toHaveBeenCalledTimes(1);
  });

  it('negatives: numbers and punctuation on iOS (the decimal pad has no minus), the signed numeric keyboard on Android', () => {
    withOS('ios', () => {
      const [input] = textInputs(
        renderWithTheme(
          <NumberInput label="Offset" value={0} min={-10} onChange={noop} />,
        ).root,
      );
      expect(input!.props.keyboardType).toBe('numbers-and-punctuation');
    });
    withOS('android', () => {
      const [input] = textInputs(
        renderWithTheme(
          <NumberInput label="Offset" value={0} min={-10} onChange={noop} />,
        ).root,
      );
      expect(input!.props.keyboardType).toBe('numeric');
    });
    const [positive] = textInputs(
      renderWithTheme(
        <NumberInput
          label="Count"
          value={0}
          min={0}
          step={1}
          onChange={noop}
        />,
      ).root,
    );
    expect(['number-pad', 'decimal-pad']).toContain(
      positive!.props.keyboardType,
    );
  });
});

describe('D10/W2: Switch on iOS keeps the system thumb and lets UISwitch dim itself (the system switch: a native opt-in)', () => {
  const rnSwitch = (root: ReactTestInstance) =>
    root.findAll(
      node =>
        (node.type as unknown) === 'RCTSwitch' ||
        node.props.onValueChange !== undefined,
    )[0]!;
  const optIn = (node: React.ReactElement) => (
    <AstryxCapabilitiesProvider
      nativePresentation={{Switch: 'adaptive-native'}}>
      {node}
    </AstryxCapabilitiesProvider>
  );

  it('iOS: no thumbColor; disabled keeps the resting track tints', () => {
    withOS('ios', () => {
      const on = rnSwitch(
        renderWithTheme(optIn(<Switch label="Wi-Fi" value onChange={noop} />))
          .root,
      );
      expect(on.props.thumbColor).toBeUndefined();
      expect(on.props.thumbTintColor).toBeUndefined();
      const enabled = rnSwitch(
        renderWithTheme(optIn(<Switch label="Wi-Fi" value onChange={noop} />))
          .root,
      );
      const disabled = rnSwitch(
        renderWithTheme(
          optIn(<Switch label="Wi-Fi" value onChange={noop} isDisabled />),
        ).root,
      );
      expect(disabled.props.onTintColor ?? disabled.props.trackColor).toEqual(
        enabled.props.onTintColor ?? enabled.props.trackColor,
      );
    });
  });

  it('Android: the surface thumb stays', () => {
    withOS('android', () => {
      const on = rnSwitch(
        renderWithTheme(optIn(<Switch label="Wi-Fi" value onChange={noop} />))
          .root,
      );
      expect(on.props.thumbColor ?? on.props.thumbTintColor).toBeDefined();
    });
  });
});

describe('D12: Slider mark labels', () => {
  it('one line at their own width (no fixed 48 pt box), centred on the tick once measured', () => {
    const marks = [
      {value: 0, label: 'Low'},
      {value: 50, label: 'Medium'},
      {value: 100, label: 'High'},
    ];
    const tree = renderWithTheme(
      <Slider label="Quality" value={50} onChange={noop} marks={marks} />,
    );
    const words = tree.root.findAll(
      node =>
        (node.type as unknown) === 'Text' && node.props.children === 'Medium',
    );
    expect(words[0]!.props.numberOfLines).toBe(1);
    const box = words[0]!.parent!;
    const holder = hosts(tree.root).find(
      node =>
        node.props.children !== undefined &&
        hosts(node).includes(words[0]!) &&
        typeof node.props.onLayout === 'function',
    )!;
    expect(flattenedStyle(holder).width).toBeUndefined();
    act(() =>
      holder.props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 52, height: 16}},
      }),
    );
    expect(flattenedStyle(holder).width).toBe(52);
    expect(box).toBeTruthy();
  });

  it('measures again when a label or the text size changes (the pinned width belonged to the old words or type)', () => {
    const marks = (middle: string) => [
      {value: 0, label: 'Low'},
      {value: 50, label: middle},
      {value: 100, label: 'High'},
    ];
    const holderOf = (
      tree: ReturnType<typeof renderWithTheme>,
      words: string,
    ) => {
      const text = tree.root.findAll(
        node =>
          (node.type as unknown) === 'Text' && node.props.children === words,
      )[0]!;
      return hosts(tree.root).find(
        node =>
          hosts(node).includes(text) &&
          typeof node.props.onLayout === 'function' &&
          node.props.children !== undefined,
      )!;
    };
    const tree = renderWithTheme(
      <Slider
        label="Quality"
        value={50}
        onChange={noop}
        marks={marks('Medium')}
      />,
    );
    act(() =>
      holderOf(tree, 'Medium').props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 52, height: 16}},
      }),
    );
    expect(flattenedStyle(holderOf(tree, 'Medium')).width).toBe(52);
    // A new label: unpinned (measuring) until its own layout arrives.
    act(() =>
      tree.update(
        themedElement(
          <Slider
            label="Quality"
            value={50}
            onChange={noop}
            marks={marks('Balanced quality')}
          />,
        ),
      ),
    );
    expect(
      flattenedStyle(holderOf(tree, 'Balanced quality')).width,
    ).toBeUndefined();
    act(() =>
      holderOf(tree, 'Balanced quality').props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 110, height: 16}},
      }),
    );
    expect(flattenedStyle(holderOf(tree, 'Balanced quality')).width).toBe(110);
    // A larger text size: the same words measure again.
    act(() =>
      tree.update(
        themedElement(
          <Slider
            label="Quality"
            value={50}
            onChange={noop}
            marks={marks('Balanced quality')}
          />,
          {textScale: 2},
        ),
      ),
    );
    expect(
      flattenedStyle(holderOf(tree, 'Balanced quality')).width,
    ).toBeUndefined();
    act(() =>
      holderOf(tree, 'Balanced quality').props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 220, height: 32}},
      }),
    );
    expect(flattenedStyle(holderOf(tree, 'Balanced quality')).width).toBe(220);
  });
});
