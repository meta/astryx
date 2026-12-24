// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * List separatorInset and ListRowFrame (library additions): where a row's hairline starts and ends. These tests check
 * what the view tree sets (the hairline's logical start margin or symmetric inline margins, which rows draw one), not
 * what a device draws.
 */
import React from 'react';
import {Text as RNText} from 'react-native';
import {act} from 'react-test-renderer';
import type {ReactTestInstance} from 'react-test-renderer';
import {flattenedStyle, renderWithTheme} from '../../test/render';
import {findByTestID, isHost} from '../../test/tree';
import {Badge} from '../Badge/Badge';
import {Icon} from '../Icon/Icon';
import {Item} from '../Item/Item';
import {ItemGlyph} from '../Item/itemGlyph';
import {scaledLineHeight} from '../theme/typography';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {List} from './List';
import {LIST_CONTRACT} from './List.contract';
import {examples} from './List.examples';
import {ListItem} from './ListItem';
import {ListRowFrame} from './listRowFrame';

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

/** Hairlines: host Views painted the border colour at the border width. */
function hairlines(root: ReactTestInstance, a: Astryx): ReactTestInstance[] {
  return root.findAll(
    node =>
      isHost(node) &&
      (node.type as unknown) === 'View' &&
      flattenedStyle(node).backgroundColor === a.border() &&
      flattenedStyle(node).height === a.tokens.size.borderWidth,
  );
}

const glyphSide = (a: Astryx) =>
  Math.max(
    a.tokens.size.elementMd,
    scaledLineHeight(a, 'label') + a.tokens.space.s2,
  );

function rows(
  count: number,
  extra: Partial<React.ComponentProps<typeof ListItem>> = {},
) {
  return Array.from({length: count}, (_, index) => (
    <ListItem
      key={index}
      id={`row-${index}`}
      label={`Row ${index}`}
      {...extra}
    />
  ));
}

describe('List separatorInset (library addition)', () => {
  it('is declared beside the contract and recorded in the gaps; density gains table in the contract', () => {
    expect(LIST_CONTRACT.core).not.toHaveProperty('separatorInset');
    expect(LIST_CONTRACT.core.density?.values).toEqual([
      'compact',
      'balanced',
      'spacious',
      'table',
    ]);
    // itemHeight and itemType are data-mode library additions (List.rowSizing.test.tsx).
    expect(LIST_CONTRACT.divergesFromUpstream).toEqual([
      'density',
      'itemHeight',
      'itemType',
    ]);
    expect(examples.gaps.some(gap => gap.text.includes('separatorInset'))).toBe(
      true,
    );
  });

  it("full: core's divider across the row, no start margin", () => {
    const {tree, a} = render(
      <List hasDividers separatorInset="full">
        {rows(3)}
      </List>,
    );
    const lines = hairlines(tree.root, a);
    expect(lines).toHaveLength(2);
    for (const line of lines) {
      expect(flattenedStyle(line).marginStart).toBeUndefined();
    }
  });

  it('text, no start slot: the hairline starts at the row padding (balanced space.s2, table space.s4)', () => {
    const balanced = render(
      <List hasDividers separatorInset="text">
        {rows(3)}
      </List>,
    );
    for (const line of hairlines(balanced.tree.root, balanced.a)) {
      expect(flattenedStyle(line).marginStart).toBe(balanced.a.tokens.space.s2);
    }
    const table = render(
      <List hasDividers density="table" separatorInset="text">
        {rows(3)}
      </List>,
    );
    for (const line of hairlines(table.tree.root, table.a)) {
      expect(flattenedStyle(line).marginStart).toBe(table.a.tokens.space.s4);
    }
  });

  it('text, ItemGlyph: past the tile to the text from the first frame (padding + tile + gap), growing with the text size', () => {
    const insets: number[] = [];
    for (const textScale of [1, 3.1]) {
      const {tree, a} = render(
        <List hasDividers density="table" separatorInset="text">
          {rows(3, {startContent: <ItemGlyph monogram="TN" />})}
        </List>,
        textScale,
      );
      const expected = a.tokens.space.s4 + glyphSide(a) + a.tokens.space.s2;
      for (const line of hairlines(tree.root, a)) {
        expect(flattenedStyle(line).marginStart).toBe(expected);
      }
      insets.push(expected);
    }
    expect(insets[1]!).toBeGreaterThan(insets[0]!);
  });

  it('text, any other start slot: measured, so the hairline follows the slot after its layout', () => {
    const {tree, a} = render(
      <List hasDividers separatorInset="text">
        <ListItem
          id="row-0"
          label="Row 0"
          startContent={<RNText testID="s0">S</RNText>}
        />
        <ListItem
          id="row-1"
          label="Row 1"
          startContent={<RNText testID="s1">S</RNText>}
        />
      </List>,
    );
    const {s2} = a.tokens.space;
    const line = () => hairlines(tree.root, a)[0]!;
    // Before layout the slot counts as zero wide: the padding and one gap.
    expect(flattenedStyle(line()).marginStart).toBe(s2 + s2);
    // The row that owns the hairline (the second) lays its slot out 24 wide.
    const slot = findByTestID(tree.root, 's1').parent!;
    let host: ReactTestInstance | null = slot;
    while (
      host &&
      !(isHost(host) && typeof host.props.onLayout === 'function')
    ) {
      host = host.parent;
    }
    act(() =>
      host!.props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 24, height: 20}},
      }),
    );
    expect(flattenedStyle(line()).marginStart).toBe(s2 + 24 + s2);
  });

  it('text: marker and start content both count', () => {
    const {tree, a} = render(
      <ListRowFrame hasSeparator separatorInset="text">
        <Item
          label="Row"
          density="table"
          marker={<ItemGlyph monogram="A" />}
          startContent={<ItemGlyph monogram="B" />}
        />
      </ListRowFrame>,
    );
    const {s2, s4} = a.tokens.space;
    expect(flattenedStyle(hairlines(tree.root, a)[0]!).marginStart).toBe(
      s4 + 2 * (glyphSide(a) + s2),
    );
  });

  it("text and auto (a leading glyph): the hairline ends at the row's trailing content margin, as iOS Settings (16 pt at table), in every density", () => {
    for (const density of [
      'compact',
      'balanced',
      'spacious',
      'table',
    ] as const) {
      for (const separatorInset of ['text', 'auto'] as const) {
        const {tree, a} = render(
          <ListRowFrame
            hasSeparator
            separatorInset={separatorInset}
            density={density}>
            <Item
              label="Row"
              density={density}
              startContent={<ItemGlyph monogram="B" />}
            />
          </ListRowFrame>,
        );
        const line = flattenedStyle(hairlines(tree.root, a)[0]!);
        // The row's own inline padding (the density's), so the line stops where the row's trailing content does.
        const row = flattenedStyle(
          tree.root.findAll(
            node =>
              isHost(node) &&
              flattenedStyle(node).paddingHorizontal !== undefined,
          )[0]!,
        );
        expect([density, separatorInset, line.marginEnd]).toEqual([
          density,
          separatorInset,
          row.paddingHorizontal,
        ]);
        if (density === 'table') {
          expect(line.marginEnd).toBe(a.tokens.space.s4);
        }
        expect(line.marginStart as number).toBeGreaterThan(
          line.marginEnd as number,
        );
      }
    }
  });

  it('auto without a leading glyph keeps the symmetric text-margin inset', () => {
    const {tree, a} = render(
      <ListRowFrame hasSeparator separatorInset="auto" density="table">
        <Item label="Row" density="table" />
      </ListRowFrame>,
    );
    const line = flattenedStyle(hairlines(tree.root, a)[0]!);
    expect(line.marginHorizontal).toBe(a.tokens.space.s4);
    expect(line.marginEnd).toBeUndefined();
  });

  it('none: no hairline, and the rows stay square in their group', () => {
    const {tree, a} = render(
      <List hasDividers separatorInset="none">
        {rows(3, {onClick: () => undefined})}
      </List>,
    );
    expect(hairlines(tree.root, a)).toHaveLength(0);
    const row = tree.root.findAll(
      node => isHost(node) && node.props.accessibilityRole === 'button',
    )[0]!;
    expect(flattenedStyle(row).borderRadius).toBe(0);
  });

  it('RTL: the insets are logical start and end margins (never left/right), so the hairline mirrors with the row', () => {
    const {tree, a} = render(
      <List hasDividers separatorInset="text">
        {rows(2, {startContent: <ItemGlyph monogram="B" />})}
      </List>,
    );
    const style = flattenedStyle(hairlines(tree.root, a)[0]!);
    expect(style.marginStart).toBeGreaterThan(0);
    expect(style.marginEnd).toBeGreaterThan(0);
    for (const physical of [
      'marginLeft',
      'marginRight',
      'paddingLeft',
      'paddingRight',
      'left',
      'right',
    ]) {
      expect(style).not.toHaveProperty(physical);
    }
  });

  it('without hasDividers there is no hairline whatever the inset', () => {
    const {tree, a} = render(<List separatorInset="text">{rows(3)}</List>);
    expect(hairlines(tree.root, a)).toHaveLength(0);
  });
});

describe('separatorInset="content": between the row\'s content edges (list-divider redesign regression)', () => {
  /** Every physical or one-sided inline offset a hairline could carry; a content hairline has none of them. */
  const ONE_SIDED = [
    'marginStart',
    'marginEnd',
    'marginLeft',
    'marginRight',
    'paddingLeft',
    'paddingRight',
    'left',
    'right',
    'start',
    'end',
  ];

  it('table density: the hairline is inset by space.s4 at both ends, the same with or without a glyph', () => {
    for (const extra of [{}, {startContent: <ItemGlyph monogram="TN" />}]) {
      const {tree, a} = render(
        <List hasDividers density="table" separatorInset="content">
          {rows(3, extra)}
        </List>,
      );
      const lines = hairlines(tree.root, a);
      expect(lines).toHaveLength(2);
      for (const line of lines) {
        const style = flattenedStyle(line);
        expect(style.marginHorizontal).toBe(a.tokens.space.s4);
        for (const key of ONE_SIDED) {
          expect(style).not.toHaveProperty(key);
        }
      }
    }
  });

  it('follows the density’s inline padding token (balanced space.s2, spacious space.s3)', () => {
    for (const [density, token] of [
      ['balanced', 's2'],
      ['spacious', 's3'],
      ['compact', 's2'],
    ] as const) {
      const {tree, a} = render(
        <List hasDividers density={density} separatorInset="content">
          {rows(2)}
        </List>,
      );
      expect([
        density,
        flattenedStyle(hairlines(tree.root, a)[0]!).marginHorizontal,
      ]).toEqual([density, a.tokens.space[token]]);
    }
  });

  it('does not grow with the text size or the tile: the rule stays on the content edges at the largest text', () => {
    const {tree, a} = render(
      <List hasDividers density="table" separatorInset="content">
        {rows(3, {startContent: <ItemGlyph monogram="TN" />})}
      </List>,
      3.1,
    );
    expect(glyphSide(a)).toBeGreaterThan(a.tokens.size.elementMd);
    for (const line of hairlines(tree.root, a)) {
      expect(flattenedStyle(line).marginHorizontal).toBe(a.tokens.space.s4);
    }
  });

  it('is symmetric, so RTL mirrors it unchanged; and the Item gets no text-inset reporter (no slot measuring)', () => {
    const {tree, a} = render(
      <List hasDividers density="table" separatorInset="content">
        <ListItem
          id="row-0"
          label="Row 0"
          startContent={<RNText testID="slot-0">S</RNText>}
        />
        <ListItem
          id="row-1"
          label="Row 1"
          startContent={<RNText testID="slot">S</RNText>}
        />
      </List>,
    );
    const style = flattenedStyle(hairlines(tree.root, a)[0]!);
    expect(style.marginHorizontal).toBe(a.tokens.space.s4);
    for (const key of ONE_SIDED) {
      expect(style).not.toHaveProperty(key);
    }
    // A text inset measures non-glyph start slots (onLayout); content needs no measurement.
    let host: ReactTestInstance | null = findByTestID(tree.root, 'slot').parent;
    while (host && !isHost(host)) {
      host = host.parent;
    }
    expect(host?.props.onLayout).toBeUndefined();
  });

  it('rows stay square in their group (the press fill reaches the group’s edges)', () => {
    const {tree} = render(
      <List hasDividers density="table" separatorInset="content">
        {rows(2, {onClick: () => undefined})}
      </List>,
    );
    const row = tree.root.findAll(
      node => isHost(node) && node.props.accessibilityRole === 'button',
    )[0]!;
    expect(flattenedStyle(row).borderRadius).toBe(0);
  });

  it('ListRowFrame: inset by its density’s padding at both ends, for an Item or any row view', () => {
    const {tree, a} = render(
      <>
        <ListRowFrame hasSeparator separatorInset="content" density="table">
          <Item
            label="Row"
            density="table"
            startContent={<ItemGlyph monogram="R" />}
          />
        </ListRowFrame>
        <ListRowFrame hasSeparator separatorInset="content" density="table">
          <RNText>An app’s own row</RNText>
        </ListRowFrame>
        <ListRowFrame hasSeparator separatorInset="content">
          <Item label="Balanced" />
        </ListRowFrame>
      </>,
    );
    expect(
      hairlines(tree.root, a).map(
        line => flattenedStyle(line).marginHorizontal,
      ),
    ).toEqual([a.tokens.space.s4, a.tokens.space.s4, a.tokens.space.s2]);
  });

  it('is the List page’s grouped-surface example, with text, full and none as its Storybook stories', () => {
    const example = examples.examples.find(
      item => item.id === 'separator-inset',
    )!;
    expect(example.props).toMatchObject({
      hasDividers: true,
      density: 'table',
      separatorInset: 'content',
    });
    expect(example.source).toContain('separatorInset="content"');
    const stories = (examples.stories ?? []).filter(
      story => story.example === 'separator-inset',
    );
    expect(stories.map(story => story.props?.separatorInset ?? null)).toEqual(
      expect.arrayContaining(['text', 'full', 'none']),
    );
  });
});

describe('separatorInset="auto": per row, text → trailing with a leading icon/glyph, symmetric at the text margin without', () => {
  const ONE_SIDED = [
    'marginStart',
    'marginEnd',
    'marginLeft',
    'marginRight',
    'left',
    'right',
    'start',
    'end',
  ];
  const PADDING = {
    compact: 's2',
    balanced: 's2',
    spacious: 's3',
    table: 's4',
  } as const;

  it('every density × with/without a leading glyph: a glyph row starts at its text (as text); a row without one is inset by the padding at both ends (as content); logical, so the same in RTL', () => {
    for (const density of [
      'compact',
      'balanced',
      'spacious',
      'table',
    ] as const) {
      for (const leading of [false, true]) {
        const extra = leading
          ? {startContent: <ItemGlyph monogram="TN" />}
          : {};
        const {tree, a} = render(
          <List hasDividers density={density} separatorInset="auto">
            {rows(3, extra)}
          </List>,
        );
        const padding = a.tokens.space[PADDING[density]];
        const lines = hairlines(tree.root, a);
        expect([density, leading, lines.length]).toEqual([density, leading, 2]);
        for (const line of lines) {
          const style = flattenedStyle(line);
          if (leading) {
            expect([
              density,
              (style.marginStart as number) > padding,
              style.marginHorizontal,
            ]).toEqual([density, true, undefined]);
          } else {
            expect([density, style.marginHorizontal]).toEqual([
              density,
              padding,
            ]);
            for (const key of ONE_SIDED) {
              expect([density, key, style[key]]).toEqual([
                density,
                key,
                undefined,
              ]);
            }
          }
          // Never a physical side: mirrors with the row in RTL.
          for (const physical of [
            'marginLeft',
            'marginRight',
            'left',
            'right',
          ]) {
            expect(style).not.toHaveProperty(physical);
          }
        }
      }
    }
  });

  it("the upper row of a boundary decides (a row's separator is its own bottom line, as UIKit's): glyph → plain starts at the glyph row's text; plain → glyph is symmetric; none below the last row", () => {
    const {tree, a} = render(
      <List hasDividers density="table" separatorInset="auto">
        <ListItem
          id="r0"
          label="Wi-Fi"
          startContent={<ItemGlyph monogram="W" />}
        />
        <ListItem id="r1" label="About" />
        <ListItem
          id="r2"
          label="Bluetooth"
          startContent={<ItemGlyph monogram="B" />}
        />
        <ListItem id="r3" label="Update" />
      </List>,
    );
    const below = (id: string) => {
      const row = findByTestID(tree.root, id);
      const lines = hairlines(row, a);
      return lines.length === 0 ? null : flattenedStyle(lines[0]!);
    };
    // Wi-Fi (glyph) → About (plain): Wi-Fi's own bottom line, from its text.
    expect(below('r0')!.marginStart as number).toBeGreaterThan(
      a.tokens.space.s4,
    );
    expect(below('r0')!.marginHorizontal).toBeUndefined();
    // About (plain) → Bluetooth (glyph): About's own line, symmetric.
    expect(below('r1')!.marginHorizontal).toBe(a.tokens.space.s4);
    // Bluetooth (glyph) → Update (plain): from Bluetooth's text.
    expect(below('r2')!.marginStart as number).toBeGreaterThan(
      a.tokens.space.s4,
    );
    // The last row draws none; three lines in all.
    expect(below('r3')).toBeNull();
    expect(hairlines(tree.root, a)).toHaveLength(3);
  });

  it('ListRowFrame takes it too (its line sits above its row, so in virtualized rows the lower row decides); the List page shows it as a story', () => {
    const {tree, a} = render(
      <ListRowFrame hasSeparator separatorInset="auto" density="table">
        <Item label="About" density="table" />
      </ListRowFrame>,
    );
    expect(flattenedStyle(hairlines(tree.root, a)[0]!).marginHorizontal).toBe(
      a.tokens.space.s4,
    );
    expect(
      (examples.stories ?? []).some(
        story => story.props?.separatorInset === 'auto',
      ),
    ).toBe(true);
  });
});

describe('a plain List defaults to auto (the List page\'s "Header, icons and badges")', () => {
  it("the example's own composition: under each icon row the divider runs from the text to the trailing margin, none under the last row", () => {
    const {tree, a} = render(
      <List hasDividers>
        <ListItem
          id="inbox"
          label="Inbox"
          description="Unread messages"
          startContent={<Icon icon="info" size="sm" color="secondary" />}
          endContent={<Badge label="12" variant="info" />}
        />
        <ListItem
          id="sent"
          label="Sent"
          startContent={<Icon icon="check" size="sm" color="secondary" />}
          endContent={<RNText>Today</RNText>}
        />
        <ListItem
          id="flagged"
          label="Flagged"
          startContent={<Icon icon="warning" size="sm" color="warning" />}
          endContent={<Badge label="2" variant="warning" />}
        />
      </List>,
    );
    const padding = a.tokens.space.s2; // balanced
    // Each row lays its icon slot out (an Icon is measured, as any start slot).
    for (const id of ['inbox', 'sent', 'flagged']) {
      // The start slot's measured host: up from the row's Icon to the first host with an onLayout.
      const icon = findByTestID(tree.root, id).findAll(
        node => typeof node.props.icon === 'string' && node.props.size === 'sm',
      )[0]!;
      let host: ReactTestInstance | null = icon;
      while (
        host &&
        !(isHost(host) && typeof host.props.onLayout === 'function')
      ) {
        host = host.parent;
      }
      act(() =>
        host!.props.onLayout({
          nativeEvent: {layout: {x: 0, y: 0, width: 16, height: 16}},
        }),
      );
    }
    const below = (id: string) =>
      hairlines(findByTestID(tree.root, id), a).map(line =>
        flattenedStyle(line),
      );
    for (const id of ['inbox', 'sent']) {
      const [line] = below(id);
      expect(line).toBeDefined();
      expect(line!.marginStart).toBe(padding + 16 + padding);
      expect(line!.marginEnd).toBe(padding);
      expect(line!.marginHorizontal).toBeUndefined();
    }
    expect(below('flagged')).toHaveLength(0);
    expect(hairlines(tree.root, a)).toHaveLength(2);
  });

  it('icon-less rows keep the symmetric inset (not full width); a mixed list follows the upper row', () => {
    const {tree, a} = render(
      <List hasDividers density="table">
        <ListItem
          id="g"
          label="Wi-Fi"
          startContent={<ItemGlyph monogram="W" />}
        />
        <ListItem id="p" label="About" />
        <ListItem id="q" label="Legal" />
      </List>,
    );
    const below = (id: string) =>
      flattenedStyle(hairlines(findByTestID(tree.root, id), a)[0]!);
    expect(below('g').marginStart as number).toBeGreaterThan(a.tokens.space.s4);
    expect(below('g').marginEnd).toBe(a.tokens.space.s4);
    expect(below('p').marginHorizontal).toBe(a.tokens.space.s4);
  });

  it('an explicit inset still wins (full stays available)', () => {
    const {tree, a} = render(
      <List hasDividers separatorInset="full">
        {rows(2, {startContent: <ItemGlyph monogram="A" />})}
      </List>,
    );
    for (const line of hairlines(tree.root, a)) {
      expect(flattenedStyle(line).marginStart).toBeUndefined();
    }
  });
});

describe('ListRowFrame (virtualized rows drawn outside a List)', () => {
  it('draws the hairline above a row that has one, inset like a List row; none for a run’s first row', () => {
    const {tree, a} = render(
      <>
        <ListRowFrame hasSeparator={false} separatorInset="text">
          <Item
            label="First"
            density="table"
            startContent={<ItemGlyph monogram="F" />}
          />
        </ListRowFrame>
        <ListRowFrame hasSeparator separatorInset="text">
          <Item
            label="Second"
            density="table"
            startContent={<ItemGlyph monogram="S" />}
          />
        </ListRowFrame>
      </>,
    );
    const lines = hairlines(tree.root, a);
    expect(lines).toHaveLength(1);
    expect(flattenedStyle(lines[0]!).marginStart).toBe(
      a.tokens.space.s4 + glyphSide(a) + a.tokens.space.s2,
    );
  });

  it('defaults to full', () => {
    const {tree, a} = render(
      <ListRowFrame hasSeparator>
        <Item label="Row" />
      </ListRowFrame>,
    );
    expect(
      flattenedStyle(hairlines(tree.root, a)[0]!).marginStart,
    ).toBeUndefined();
  });
});
