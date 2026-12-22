// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Status marks in an Item slot (library addition): a StatusDot or Badge stays centred on the label's first line at
 * every text size, with the density's token gap to the text. The test renderer has no layout, so these tests feed the
 * row's layout through its onLayout handlers and check what the view tree is handed (the mark's shift, the slot gap,
 * what stays unshifted), not what a device draws.
 */
import React from 'react';
import {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {flattenedStyle, renderWithTheme} from '../../test/render';
import {findByTestID, findByText, isHost} from '../../test/tree';
import {Badge} from '../Badge/Badge';
import {HStack} from '../HStack/HStack';
import {Icon} from '../Icon/Icon';
import {StatusDot} from '../StatusDot/StatusDot';
import {scaledLineHeight} from '../theme/typography';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {Item} from './Item';
import {ItemGlyph} from './itemGlyph';

function Probe({onValue}: {onValue: (a: Astryx) => void}) {
  onValue(useAstryx());
  return null;
}

function render(node: React.ReactElement, textScale = 1) {
  let a: Astryx | undefined;
  const tree = renderWithTheme(
    <>
      {node}
      <Probe onValue={value => (a = value)} />
    </>,
    {textScale},
  );
  return {tree, a: a as Astryx};
}

const LABEL = 'A component name long enough to wrap at the largest text size';
const DESCRIPTION =
  'A description that runs to two lines at the default size and many more at the largest one';

/** The row the way the doc site's look D draws a component row: glyph, words, status mark and chevron. */
function row(
  mark: React.ReactNode,
  extra: Partial<React.ComponentProps<typeof Item>> = {},
  description: string | null = DESCRIPTION,
) {
  return (
    <Item
      id="row"
      label={LABEL}
      {...(description !== null ? {description} : null)}
      density="table"
      startContent={<ItemGlyph monogram="AC" />}
      endContent={
        <HStack gap={2} vAlign="center">
          {mark}
          <Icon id="chevron" icon="chevronRight" size="sm" color="tertiary" />
        </HStack>
      }
      onClick={() => undefined}
      {...extra}
    />
  );
}

/** The text column: the host View holding the label's Text. */
function textColumn(tree: ReactTestRenderer, label = LABEL): ReactTestInstance {
  let node: ReactTestInstance | null = findByText(tree.root, label);
  while (node && !(isHost(node) && (node.type as unknown) === 'View')) {
    node = node.parent;
  }
  return node!;
}

/** Feeds the row's layout: its height and its text column's top. */
function layout(
  tree: ReactTestRenderer,
  rowHeight: number,
  textTop: number,
  label = LABEL,
) {
  const root = findByTestID(tree.root, 'row');
  act(() =>
    root.props.onLayout({
      nativeEvent: {layout: {x: 0, y: 0, width: 390, height: rowHeight}},
    }),
  );
  act(() =>
    textColumn(tree, label).props.onLayout({
      nativeEvent: {
        layout: {
          x: 60,
          y: textTop,
          width: 280,
          height: rowHeight - 2 * textTop,
        },
      },
    }),
  );
}

const translateY = (node: ReactTestInstance): number => {
  const transform = flattenedStyle(node).transform as
    Array<{translateY?: number}> | undefined;
  return (
    transform?.find(entry => entry.translateY !== undefined)?.translateY ?? 0
  );
};

describe('status marks on the first line (Item slots)', () => {
  it.each([1, 1.35, 2, 3.1])(
    'a trailing StatusDot centres on the label’s first line at text scale %s; the chevron stays centred',
    textScale => {
      const {tree, a} = render(
        row(<StatusDot id="dot" variant="warning" label="Partial" />),
        textScale,
      );
      // A wrapped row: the text column starts at the block padding and is much taller than one line.
      const textTop = a.tokens.space.s2;
      const rowHeight =
        textTop * 2 +
        scaledLineHeight(a, 'body') * 3 +
        scaledLineHeight(a, 'supporting') * 4;
      layout(tree, rowHeight, textTop);
      const firstLineCentre = textTop + scaledLineHeight(a, 'body') / 2;
      const dot = findByTestID(tree.root, 'dot');
      // Centred in its slot the dot sits at rowHeight / 2; the shift moves it to the first line's centre.
      expect(rowHeight / 2 + translateY(dot)).toBeCloseTo(firstLineCentre, 0);
      expect(translateY(dot)).toBeLessThan(0);
      expect(translateY(findByTestID(tree.root, 'chevron'))).toBe(0);
    },
  );

  it('a trailing Badge does the same', () => {
    const {tree, a} = render(
      row(<Badge id="badge" label="Partial" variant="warning" />),
      3.1,
    );
    const textTop = a.tokens.space.s2;
    const rowHeight = 400;
    layout(tree, rowHeight, textTop);
    expect(
      rowHeight / 2 + translateY(findByTestID(tree.root, 'badge')),
    ).toBeCloseTo(textTop + scaledLineHeight(a, 'body') / 2, 0);
  });

  it('a one-line row needs no shift (the slot is already on the line)', () => {
    const {tree, a} = render(
      row(
        <StatusDot id="dot" variant="warning" label="Partial" />,
        {label: 'Button'},
        null,
      ),
    );
    const line = scaledLineHeight(a, 'body');
    const rowHeight = 44;
    layout(tree, rowHeight, (rowHeight - line) / 2, 'Button');
    expect(translateY(findByTestID(tree.root, 'dot'))).toBe(0);
  });

  it('before the row has laid out, and outside an Item, a mark is not shifted', () => {
    const inRow = render(
      row(<StatusDot id="dot" variant="warning" label="Partial" />),
    );
    expect(translateY(findByTestID(inRow.tree.root, 'dot'))).toBe(0);
    const alone = render(
      <StatusDot id="dot" variant="warning" label="Partial" />,
    );
    expect(translateY(findByTestID(alone.tree.root, 'dot'))).toBe(0);
    expect(findByTestID(alone.tree.root, 'dot').props.onLayout).toBeUndefined();
  });

  it('a row without marks does not measure itself', () => {
    const {tree} = render(row(null));
    expect(findByTestID(tree.root, 'row').props.onLayout).toBeUndefined();
    expect(textColumn(tree).props.onLayout).toBeUndefined();
  });

  it('align="first-line" already centres the slot on the first line: no shift, the slot box is one line tall', () => {
    const {tree, a} = render(
      row(<StatusDot id="dot" variant="warning" label="Partial" />, {
        align: 'first-line',
      }),
      3.1,
    );
    expect(findByTestID(tree.root, 'row').props.onLayout).toBeUndefined();
    expect(translateY(findByTestID(tree.root, 'dot'))).toBe(0);
    const slot = findByTestID(tree.root, 'chevron');
    let box: ReactTestInstance | null = slot;
    while (
      box &&
      !(
        isHost(box) &&
        flattenedStyle(box).flexShrink === 0 &&
        flattenedStyle(box).minHeight !== undefined
      )
    ) {
      box = box.parent;
    }
    expect(flattenedStyle(box!).minHeight).toBe(scaledLineHeight(a, 'body'));
  });

  it.each([1, 3.1])(
    'the mark keeps the density’s token gap to the text and never shrinks (text scale %s)',
    textScale => {
      const {tree, a} = render(
        row(<StatusDot id="dot" variant="warning" label="Partial" />),
        textScale,
      );
      expect(flattenedStyle(findByTestID(tree.root, 'row')).gap).toBe(
        a.tokens.space.s2,
      );
      expect(flattenedStyle(textColumn(tree))).toMatchObject({
        flexShrink: 1,
        minWidth: 0,
      });
      let slot: ReactTestInstance | null = findByTestID(tree.root, 'dot');
      while (
        slot &&
        !(
          isHost(slot) &&
          flattenedStyle(slot).flexShrink === 0 &&
          slot.parent &&
          findByTestID(tree.root, 'row') === nearestHost(slot.parent)
        )
      ) {
        slot = slot.parent;
      }
      expect(slot).not.toBeNull();
      expect(flattenedStyle(slot!).flexShrink).toBe(0);
    },
  );
});

function nearestHost(node: ReactTestInstance | null): ReactTestInstance | null {
  let current = node;
  while (current && !isHost(current)) {
    current = current.parent;
  }
  return current;
}
