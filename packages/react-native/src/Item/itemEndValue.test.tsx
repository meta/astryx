// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Item / ListItem `endValue` (library addition, UIKit's value cell): beside the end content at the default sizes; under
 * the label at accessibility sizes with the accessory kept at the end; read after the description on a pressable row.
 * These tests check the view tree, not what a device draws; the width check is an estimate (see there).
 */
import React from 'react';
import type {ReactTestInstance} from 'react-test-renderer';
import {flattenedStyle, renderWithTheme} from '../../test/render';
import {findByTestID, findByText, isHost} from '../../test/tree';
import {Icon} from '../Icon/Icon';
import {List} from '../List/List';
import {ListItem} from '../List/ListItem';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {Item} from './Item';

function Probe({onValue}: {onValue: (a: Astryx) => void}) {
  onValue(useAstryx());
  return null;
}

const DENSITIES = ['compact', 'balanced', 'spacious', 'table'] as const;
/** The text column: the host View holding the label (its nearest host ancestor). */
const labelColumn = (root: ReactTestInstance, label: string) => {
  let at: ReactTestInstance | null = findByText(root, label).parent;
  while (at && !(isHost(at) && (at.type as unknown) === 'View')) {
    at = at.parent;
  }
  return at!;
};
const inside = (node: ReactTestInstance, container: ReactTestInstance) => {
  for (let at: ReactTestInstance | null = node; at; at = at.parent) {
    if (at === container) {
      return true;
    }
  }
  return false;
};

describe('Item endValue (library addition)', () => {
  for (const density of DENSITIES) {
    for (const withChevron of [false, true]) {
      it(`${density}, ${withChevron ? 'with' : 'without'} a chevron: beside the end content at the default size (secondary, the label's type); under the label at AX sizes, the chevron staying at the end`, () => {
        for (const textScale of [1, 3.1]) {
          let a: Astryx | undefined;
          const tree = renderWithTheme(
            <>
              <Item
                label="Container"
                density={density}
                endValue="12"
                {...(withChevron
                  ? {
                      endContent: (
                        <Icon id="chevron" icon="chevronRight" size="sm" />
                      ),
                    }
                  : null)}
              />
              <Probe onValue={value => (a = value)} />
            </>,
            {textScale},
          );
          const column = labelColumn(tree.root, 'Container');
          const value = findByText(tree.root, '12');
          expect(flattenedStyle(value).color).toBe(
            a!.tokens.color.textSecondary,
          );
          expect(flattenedStyle(value).fontSize).toBe(
            flattenedStyle(findByText(tree.root, 'Container')).fontSize,
          );
          expect([
            density,
            withChevron,
            textScale,
            inside(value, column),
          ]).toEqual([density, withChevron, textScale, textScale > 1]);
          if (withChevron) {
            expect([
              density,
              textScale,
              inside(findByTestID(tree.root, 'chevron'), column),
            ]).toEqual([density, textScale, false]);
          }
          if (textScale > 1) {
            expect(flattenedStyle(value)).toMatchObject({
              alignSelf: 'flex-start',
            });
          }
        }
      });
    }
  }

  it('AX5, default density: the label keeps the row width beside only the chevron, so "Container" fits on one line (estimate)', () => {
    let a: Astryx | undefined;
    const tree = renderWithTheme(
      <>
        <Item
          label="Container"
          endValue="128"
          endContent={<Icon id="chevron" icon="chevronRight" size="sm" />}
        />
        <Probe onValue={value => (a = value)} />
      </>,
      {textScale: 3.1},
    );
    const label = findByText(tree.root, 'Container');
    // The label is never clamped and its column takes the rest of the row.
    expect(label.props.numberOfLines).toBeUndefined();
    expect(flattenedStyle(labelColumn(tree.root, 'Container'))).toMatchObject({
      flexGrow: 1,
      flexShrink: 1,
      minWidth: 0,
    });
    // Only the chevron shares the row with the label: the value moved under it.
    const endSlot = findByTestID(tree.root, 'chevron');
    expect(
      inside(findByText(tree.root, '128'), labelColumn(tree.root, 'Container')),
    ).toBe(true);
    // Estimate (not a device measurement): a 375 pt phone, the balanced inline padding at both ends, the chevron's
    // box and the slot gap leave the label at least nine glyphs at 0.62 em each (a generous average for the body
    // face's lowercase), so "Container" does not need a mid-word break.
    const fontSize = Number(flattenedStyle(label).fontSize);
    const padding = a!.tokens.space.s2;
    const chevron = Number(
      flattenedStyle(endSlot).width ?? flattenedStyle(endSlot).height ?? 24,
    );
    const available = 375 - 2 * padding - chevron - a!.tokens.space.s2;
    expect(available).toBeGreaterThanOrEqual(9 * 0.62 * fontSize);
  });

  it('a pressable row reads the value after the description; disabled draws it in the disabled colour', () => {
    let a: Astryx | undefined;
    const tree = renderWithTheme(
      <>
        <List>
          <ListItem
            id="r"
            label="About"
            description="This phone"
            endValue="17.2"
            onClick={() => undefined}
          />
          <ListItem id="d" label="Storage" endValue="64 GB" isDisabled />
        </List>
        <Probe onValue={value => (a = value)} />
      </>,
    );
    const pressable = findByTestID(tree.root, 'r').findAll(
      node => isHost(node) && node.props.accessibilityRole === 'button',
    )[0]!;
    expect(String(pressable.props.accessibilityLabel)).toMatch(
      /About.*This phone.*17\.2/,
    );
    expect(flattenedStyle(findByText(tree.root, '64 GB')).color).toBe(
      a!.tokens.color.textDisabled,
    );
  });
  it('below AX a long value wraps (nothing truncates); its slot shrinks with the label and never takes more than half the row', () => {
    const tree = renderWithTheme(
      <Item
        label="Wi-Fi"
        endValue="Conference room guest network (5 GHz)"
        endContent={<Icon id="chevron" icon="chevronRight" size="sm" />}
      />,
      {textScale: 1},
    );
    const value = findByText(
      tree.root,
      'Conference room guest network (5 GHz)',
    );
    expect(value.props.numberOfLines).toBeUndefined();
    expect(value.props.ellipsizeMode).toBeUndefined();
    let slot: ReactTestInstance | null = value.parent;
    while (slot && !(isHost(slot) && flattenedStyle(slot).maxWidth === '50%')) {
      slot = slot.parent;
    }
    expect(slot).not.toBeNull();
    expect(flattenedStyle(slot!)).toMatchObject({flexShrink: 1, minWidth: 0});
  });

  it('below AX a short value beside a long label keeps no larger shrink weight than the label (UIKit keeps a short value whole and wraps the title)', () => {
    const tree = renderWithTheme(
      <Item
        label="Personal hotspot sharing for nearby devices"
        endValue="Off"
        endContent={<Icon id="chevron" icon="chevronRight" size="sm" />}
      />,
      {textScale: 1},
    );
    const value = findByText(tree.root, 'Off');
    const labelShrink = Number(
      flattenedStyle(
        labelColumn(tree.root, 'Personal hotspot sharing for nearby devices'),
      ).flexShrink,
    );
    expect(Number(flattenedStyle(value).flexShrink)).toBeLessThanOrEqual(
      labelShrink,
    );
    let slot: ReactTestInstance | null = value.parent;
    while (slot && !(isHost(slot) && flattenedStyle(slot).maxWidth === '50%')) {
      slot = slot.parent;
    }
    expect(Number(flattenedStyle(slot!).flexShrink)).toBeLessThanOrEqual(
      labelShrink,
    );
    // The label is never clamped, so it wraps instead.
    expect(
      findByText(tree.root, 'Personal hotspot sharing for nearby devices').props
        .numberOfLines,
    ).toBeUndefined();
    expect(value.props.numberOfLines).toBeUndefined();
  });
});
