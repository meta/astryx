// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * List variant="insetGrouped", footer and separatorColor (library additions: iOS Settings' grouped list). These tests
 * check what the view tree sets (the card, the header and footer outside it on the text line, the frame rule, the
 * divider colour), not what a device draws.
 */
import React from 'react';
import {Platform, StyleSheet} from 'react-native';
import type {ReactTestInstance} from 'react-test-renderer';
import {renderWithTheme} from '../../test/render';
import {findByTestID, isHost} from '../../test/tree';
import {ItemGlyph} from '../Item/itemGlyph';
import {lightnessStep} from '../internal/paint';
import {AUTO_EDGE_BELOW} from '../SearchField/internal/fill';
import {
  contrastOf,
  destructiveTextFor,
  groupedBackground,
  separatorColor,
  TEXT_CONTRAST,
} from '../theme/contrast';
import {SurroundingText} from '../internal/surroundingText';
import {ASTRYX_THEMES} from '../theme/generated/themes';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {Text} from '../Text/Text';
import {List} from './List';
import {ListItem} from './ListItem';

function Probe({onValue}: {onValue: (a: Astryx) => void}) {
  onValue(useAstryx());
  return null;
}

const style = (node: ReactTestInstance) =>
  (StyleSheet.flatten(node.props.style) ?? {}) as Record<string, unknown>;
const hairlines = (root: ReactTestInstance, a: Astryx) =>
  root.findAll(
    node =>
      isHost(node) &&
      (node.type as unknown) === 'View' &&
      style(node).height === a.tokens.size.borderWidth &&
      typeof style(node).backgroundColor === 'string',
  );

function grouped(
  extra: Partial<React.ComponentProps<typeof List>> = {},
  options: Parameters<typeof renderWithTheme>[1] = {},
) {
  let a: Astryx | undefined;
  const tree = renderWithTheme(
    <>
      <List
        id="g"
        variant="insetGrouped"
        hasDividers
        density="table"
        header="Connections"
        footer="Turn these off to save battery."
        {...extra}>
        <ListItem
          id="r0"
          label="Wi-Fi"
          startContent={<ItemGlyph monogram="W" />}
        />
        <ListItem id="r1" label="About" />
        <ListItem id="r2" label="Update" />
      </List>
      <Probe onValue={value => (a = value)} />
    </>,
    options,
  );
  return {tree, a: a as Astryx};
}

/** The card: the host View painted the surface colour with the container radius. */
const cardOf = (root: ReactTestInstance, a: Astryx) =>
  root.findAll(
    node =>
      isHost(node) &&
      style(node).backgroundColor === a.tokens.color.backgroundSurface &&
      style(node).borderRadius === a.tokens.radius.container,
  )[0]!;

describe('List variant="insetGrouped" (library addition)', () => {
  it("the rows sit in a rounded surface card (clipped); the header and footer are outside it, plain secondary words on the rows' text line (sentence case, wrapping)", () => {
    const {tree, a} = grouped();
    const root = findByTestID(tree.root, 'g');
    const card = cardOf(root, a);
    expect(style(card)).toMatchObject({overflow: 'hidden'});
    expect(
      card.findAll(node => node.props.testID === 'r0').length,
    ).toBeGreaterThan(0);
    const words = root.findAllByType(Text);
    const header = words.find(node => node.props.children === 'Connections')!;
    const footer = words.find(
      node => node.props.children === 'Turn these off to save battery.',
    )!;
    // iOS 26 Settings: the header in the body size, the footer in the supporting size, both secondary.
    expect(header.props).toMatchObject({type: 'body', color: 'secondary'});
    expect(footer.props).toMatchObject({
      type: 'supporting',
      color: 'secondary',
    });
    for (const node of [header, footer]) {
      expect(node.props.maxLines).toBeUndefined();
      expect(card.findAll(inner => inner === node)).toHaveLength(0);
      let at: ReactTestInstance | null = node;
      let padding: unknown;
      while (at && padding === undefined) {
        if (isHost(at)) {
          padding = style(at).paddingHorizontal;
        }
        at = at.parent;
      }
      expect(padding).toBe(a.tokens.space.s4);
    }
    // Sentence case: nothing uppercases the words.
    for (const node of root.findAll(
      n => isHost(n) && style(n).textTransform !== undefined,
    )) {
      expect(style(node).textTransform).not.toBe('uppercase');
    }
  });

  it('dividers default to separatorInset="auto" (the library default) and an explicit inset wins', () => {
    const auto = grouped();
    const lines = hairlines(cardOf(auto.tree.root, auto.a), auto.a).map(style);
    // Wi-Fi (glyph) → About: from Wi-Fi's text; About → Update: symmetric.
    expect(lines[0]!.marginStart as number).toBeGreaterThan(
      auto.a.tokens.space.s4,
    );
    expect(lines[1]!.marginHorizontal).toBe(auto.a.tokens.space.s4);
    const full = grouped({separatorInset: 'full'});
    for (const line of hairlines(cardOf(full.tree.root, full.a), full.a).map(
      style,
    )) {
      expect(line.marginStart).toBeUndefined();
      expect(line.marginHorizontal).toBeUndefined();
    }
  });

  it('iOS: the card never draws a frame (as Settings and a native reference app), in every theme and mode', () => {
    for (const {name} of ASTRYX_THEMES) {
      for (const mode of ['light', 'dark'] as const) {
        const {tree, a} = grouped({}, {theme: name, mode});
        expect([
          name,
          mode,
          Number(style(cardOf(tree.root, a)).borderWidth ?? 0),
        ]).toEqual([name, mode, 0]);
      }
    }
  });

  it("Android: the card draws a hairline frame only where its surface is faint on the page (SearchField's rule), in every theme and mode", () => {
    const os = Platform.OS;
    Object.defineProperty(Platform, 'OS', {
      value: 'android',
      configurable: true,
    });
    let framedSeen = 0;
    try {
      for (const {name} of ASTRYX_THEMES) {
        for (const mode of ['light', 'dark'] as const) {
          const {tree, a} = grouped({}, {theme: name, mode});
          const card = cardOf(tree.root, a);
          const faint =
            lightnessStep(
              a.tokens.color.backgroundSurface,
              groupedBackground(a),
            ) < AUTO_EDGE_BELOW[mode];
          expect([
            name,
            mode,
            Number(style(card).borderWidth ?? 0) > 0,
          ]).toEqual([name, mode, faint]);
          if (faint) {
            framedSeen += 1;
            expect([name, mode, style(card).borderColor]).toEqual([
              name,
              mode,
              separatorColor(a),
            ]);
          }
        }
      }
    } finally {
      Object.defineProperty(Platform, 'OS', {value: os, configurable: true});
    }
    expect(framedSeen).toBeGreaterThan(0);
  });
});

describe('List footer and separatorColor (library additions)', () => {
  it('a plain List draws its footer under the rows as secondary supporting text', () => {
    const tree = renderWithTheme(
      <List id="p" footer="Updated just now">
        <ListItem label="One" />
      </List>,
    );
    const footer = findByTestID(tree.root, 'p')
      .findAllByType(Text)
      .find(node => node.props.children === 'Updated just now')!;
    expect(footer.props).toMatchObject({
      type: 'supporting',
      color: 'secondary',
    });
  });

  it('separatorColor="border": the plain theme border in every mode (dark too); auto: the theme separator (borderEmphasized in dark)', () => {
    for (const mode of ['light', 'dark'] as const) {
      const border = grouped({separatorColor: 'border'}, {mode});
      for (const line of hairlines(
        cardOf(border.tree.root, border.a),
        border.a,
      )) {
        expect([mode, style(line).backgroundColor]).toEqual([
          mode,
          border.a.border(),
        ]);
      }
      const auto = grouped({}, {mode});
      for (const line of hairlines(cardOf(auto.tree.root, auto.a), auto.a)) {
        expect([mode, style(line).backgroundColor]).toEqual([
          mode,
          separatorColor(auto.a),
        ]);
      }
    }
  });
});

describe('List insetGrouped: the card owns the rows', () => {
  it('rows are square and gapless with or without dividers, and edge does not move them (no negative margins inside the clipped card)', () => {
    for (const hasDividers of [false, true]) {
      for (const edge of ['padded', 'flush', 'outset', 'bleed'] as const) {
        const tree = renderWithTheme(
          <List variant="insetGrouped" hasDividers={hasDividers} edge={edge}>
            <ListItem id="a0" label="One" onClick={() => undefined} />
            <ListItem id="a1" label="Two" onClick={() => undefined} />
          </List>,
        );
        for (const id of ['a0', 'a1']) {
          const frame = style(findByTestID(tree.root, id));
          expect([
            hasDividers,
            edge,
            id,
            frame.marginHorizontal ?? 0,
            frame.marginTop ?? 0,
          ]).toEqual([hasDividers, edge, id, 0, 0]);
        }
        const pressable = tree.root.findAll(
          node => isHost(node) && node.props.accessibilityRole === 'button',
        );
        for (const row of pressable) {
          expect([hasDividers, edge, style(row).borderRadius ?? 0]).toEqual([
            hasDividers,
            edge,
            0,
          ]);
        }
      }
    }
  });

  it('a windowed List (its own scroller, data mode) fills the card, which fills its bounded parent; the rows stay inside the card', () => {
    let a: Astryx | undefined;
    const items = Array.from({length: 12}, (_, index) => `Row ${index}`);
    const tree = renderWithTheme(
      <>
        <List
          id="w"
          variant="insetGrouped"
          hasDividers
          header="Files"
          data={items}
          keyOf={item => item}
          renderItem={item => <ListItem id={`w-${item}`} label={item} />}
          itemHeight={44}
        />
        <Probe onValue={value => (a = value)} />
      </>,
    );
    const root = findByTestID(tree.root, 'w');
    expect(style(root)).toMatchObject({flexGrow: 1});
    const card = cardOf(root, a!);
    expect(style(card)).toMatchObject({flexGrow: 1, overflow: 'hidden'});
    // Rows drawn so far sit inside the card; the header outside.
    const drawn = root.findAll(
      node =>
        typeof node.props.testID === 'string' &&
        node.props.testID.startsWith('w-Row'),
    );
    for (const row of drawn) {
      expect(card.findAll(node => node === row)).toHaveLength(1);
    }
    expect(
      card.findAllByType(Text).some(node => node.props.children === 'Files'),
    ).toBe(false);
  });
});

describe('Item / ListItem tone="destructive" (library addition)', () => {
  it('the label and the leading slot in the error colour stepped to 4.5:1 on the surface, page and pressed fill (the token where it passes); the description and trailing content stay as drawn; disabled wins; in every theme and mode', () => {
    for (const {name} of ASTRYX_THEMES) {
      for (const mode of ['light', 'dark'] as const) {
        let a: Astryx | undefined;
        const tree = renderWithTheme(
          <>
            <List>
              <ListItem
                id="d"
                label="Sign out"
                description="Your files stay on this device"
                tone="destructive"
                startContent={<ItemGlyph monogram="S" />}
                endContent={<Text>Now</Text>}
                onClick={() => undefined}
              />
              <ListItem
                id="x"
                label="Delete account"
                tone="destructive"
                isDisabled
              />
            </List>
            <Probe onValue={value => (a = value)} />
          </>,
          {theme: name, mode},
        );
        const c = a!.tokens.color;
        const red = destructiveTextFor(c);
        const text = (id: string, words: string) =>
          findByTestID(tree.root, id).findAll(
            node => isHost(node) && node.props.children === words,
          )[0]!;
        expect([name, mode, style(text('d', 'Sign out')).color]).toEqual([
          name,
          mode,
          red,
        ]);
        for (const backdrop of [c.backgroundSurface, c.backgroundBody]) {
          expect([
            name,
            mode,
            contrastOf(red, backdrop)! >= TEXT_CONTRAST,
          ]).toEqual([name, mode, true]);
        }
        expect([
          name,
          mode,
          style(text('d', 'Your files stay on this device')).color,
        ]).not.toEqual([name, mode, red]);
        // The leading slot inherits the red; the trailing words do not.
        const row = findByTestID(tree.root, 'd');
        expect(
          row
            .findAllByType(SurroundingText)
            .some(node => node.props.color === red),
        ).toBe(true);
        expect([name, mode, style(text('d', 'Now')).color]).not.toEqual([
          name,
          mode,
          red,
        ]);
        expect([name, mode, style(text('x', 'Delete account')).color]).toEqual([
          name,
          mode,
          c.textDisabled,
        ]);
      }
    }
  });

  it("the leading slot's red keeps the row's text style (SurroundingText replaces the whole context): text start content inherits the label's size and family, in red", () => {
    let a: Astryx | undefined;
    const tree = renderWithTheme(
      <>
        <List>
          <ListItem
            id="t"
            label="Sign out"
            tone="destructive"
            startContent={
              <Text type="inherit" color="inherit">
                ⏻
              </Text>
            }
          />
          <ListItem
            id="n"
            label="Sign out"
            startContent={
              <Text type="inherit" color="inherit">
                ⏻
              </Text>
            }
          />
        </List>
        <Probe onValue={value => (a = value)} />
      </>,
    );
    const glyph = (id: string) =>
      style(
        findByTestID(tree.root, id).findAll(
          node => isHost(node) && node.props.children === '⏻',
        )[0]!,
      );
    expect(glyph('t').color).toBe(destructiveTextFor(a!.tokens.color));
    expect(glyph('t').fontSize).toBe(glyph('n').fontSize);
    expect(glyph('t').fontFamily).toBe(glyph('n').fontFamily);
  });
});
