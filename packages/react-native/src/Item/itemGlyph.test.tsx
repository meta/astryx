// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * ItemGlyph (library addition): the muted monogram or icon tile an Item leads with. These tests check what the view
 * tree sets (tile size and paint, the words, what assistive technology is told to skip), not what a device draws or
 * what VoiceOver or TalkBack read.
 */
import React from 'react';
import renderer, {act} from 'react-test-renderer';
import {flattenedStyle, renderWithTheme} from '../../test/render';
import {expectTwoThemes} from '../../test/themes';
import {
  findByTestID,
  findByText,
  iconGlyphs,
  iconTint,
  isHost,
} from '../../test/tree';
import {wireColor} from '../Vector/internal/encode';
import {Icon} from '../Icon/Icon';
import {scaledLineHeight} from '../theme/typography';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {Item} from './Item';
import {examples} from './Item.examples';
import {ITEM_GLYPH_TONES, ItemGlyph, isItemGlyph} from './itemGlyph';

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

describe('ItemGlyph', () => {
  it('a monogram tile: backgroundMuted, radius.inner, label type semibold in textSecondary', () => {
    const {tree, a} = render(<ItemGlyph id="g" monogram="TN" />);
    const tile = findByTestID(tree.root, 'g');
    expect(flattenedStyle(tile)).toMatchObject({
      backgroundColor: a.tokens.color.backgroundMuted,
      borderRadius: a.tokens.radius.inner,
      alignItems: 'center',
      justifyContent: 'center',
      flexShrink: 0,
    });
    const words = findByText(tree.root, 'TN');
    expect(flattenedStyle(words)).toMatchObject({
      color: a.tokens.color.textSecondary,
      fontSize: a.tokens.font.label.size,
    });
    expect(words.props.numberOfLines).toBe(1);
  });

  it('an icon tile draws the icon in the secondary colour', () => {
    const {tree} = render(<ItemGlyph id="g" icon="info" />);
    const icon = tree.root.findByType(Icon);
    expect(icon.props).toMatchObject({icon: 'info', color: 'secondary'});
  });

  it('is sized from the label line: max(size.elementMd, label line + space.s2), growing with the text size, uncapped', () => {
    const sides: number[] = [];
    for (const textScale of [0.8, 1, 2, 3.1]) {
      const {tree, a} = render(<ItemGlyph id="g" monogram="B" />, textScale);
      const style = flattenedStyle(findByTestID(tree.root, 'g'));
      const side = Math.max(
        a.tokens.size.elementMd,
        scaledLineHeight(a, 'label') + a.tokens.space.s2,
      );
      expect(style).toMatchObject({width: side, height: side});
      expect(side).toBeGreaterThanOrEqual(a.tokens.size.elementMd);
      sides.push(side);
    }
    // The largest size is about the label line's own growth (no cap): strictly larger than the default.
    expect(sides[3]!).toBeGreaterThan(sides[1]!);
    expect(sides[2]!).toBeGreaterThan(sides[1]!);
  });

  it('is silent: hidden from VoiceOver and TalkBack, and a pressable row is named by its own words only', () => {
    const {tree} = render(
      <Item
        id="row"
        label="Button"
        description="Triggers an action"
        startContent={<ItemGlyph id="g" monogram="B" />}
        onClick={() => undefined}
      />,
    );
    const tile = findByTestID(tree.root, 'g');
    expect(tile.props).toMatchObject({
      accessible: false,
      accessibilityElementsHidden: true,
      importantForAccessibility: 'no-hide-descendants',
    });
    const row = tree.root.findAll(
      node => isHost(node) && node.props.accessibilityRole === 'button',
    )[0]!;
    expect(row.props.accessibilityLabel).toBe('Button, Triggers an action');
  });

  it('tone (library addition): the tile is background<Tone>; letters text<Tone>, an icon icon<Tone>; every tone resolves', () => {
    const {tree, a} = render(<ItemGlyph id="g" monogram="C" tone="orange" />);
    expect(flattenedStyle(findByTestID(tree.root, 'g')).backgroundColor).toBe(
      a.tokens.color.backgroundOrange,
    );
    const words = findByText(tree.root, 'C');
    expect(flattenedStyle(words).color).toBe(a.tokens.color.textOrange);
    const icon = render(<ItemGlyph id="g" icon="home" tone="blue" />);
    expect(
      flattenedStyle(findByTestID(icon.tree.root, 'g')).backgroundColor,
    ).toBe(icon.a.tokens.color.backgroundBlue);
    const tinted = iconGlyphs(icon.tree.root);
    expect(tinted.length).toBeGreaterThan(0);
    expect(iconTint(tinted[0]!)).toBe(wireColor(icon.a.tokens.color.iconBlue));
    for (const tone of ITEM_GLYPH_TONES) {
      const each = render(<ItemGlyph id="g" monogram="X" tone={tone} />);
      expect(
        flattenedStyle(findByTestID(each.tree.root, 'g')).backgroundColor,
      ).toEqual(expect.any(String));
    }
    // No tone: the muted tile, as before.
    const plain = render(<ItemGlyph id="g" monogram="C" />);
    expect(
      flattenedStyle(findByTestID(plain.tree.root, 'g')).backgroundColor,
    ).toBe(plain.a.tokens.color.backgroundMuted);
  });

  it('base props: id → testID + nativeID; isHidden hides it', () => {
    const {tree} = render(<ItemGlyph id="g" monogram="B" isHidden />);
    const tile = findByTestID(tree.root, 'g');
    expect(tile.props.nativeID).toBe('g');
    expect(flattenedStyle(tile).display).toBe('none');
  });

  it('isItemGlyph recognises the element (Item reads its side without a layout pass)', () => {
    expect(isItemGlyph(<ItemGlyph monogram="B" />)).toBe(true);
    expect(isItemGlyph(<Icon icon="info" />)).toBe(false);
    expect(isItemGlyph('B')).toBe(false);
    expect(ItemGlyph.astryxPart).toBe('ItemGlyph');
  });

  it('is recorded as a library addition in the Item gaps and shown in an example', () => {
    expect(examples.gaps.some(gap => gap.text.includes('ItemGlyph'))).toBe(
      true,
    );
    expect(examples.examples.some(example => example.id === 'glyph')).toBe(
      true,
    );
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(<ItemGlyph id="g" monogram="TN" />, root => [
      findByTestID(root, 'g'),
      findByText(root, 'TN'),
    ]);
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(<ItemGlyph id="g" monogram="AD" />);
    });
    expect(findByTestID(tree!.root, 'g')).toBeTruthy();
  });
});
