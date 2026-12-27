// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * List `rowMinHeight` (library addition): the rows' minimum height at the default text size, grown with the text size,
 * never below the platform's minimum touch target. These tests check what the view tree sets (the row frame's minimum
 * height, which host carries the press), not what a device draws.
 */
import React from 'react';
import {Platform, StyleSheet} from 'react-native';
import type {ReactTestInstance} from 'react-test-renderer';
import {renderWithTheme} from '../../test/render';
import {findByTestID, isHost} from '../../test/tree';
import {Item} from '../Item/Item';
import {ItemGlyph} from '../Item/itemGlyph';
import {MIN_TOUCH_TARGET} from '../platform/constants';
import {List, type ListProps} from './List';
import {ListItem} from './ListItem';

const style = (node: ReactTestInstance) =>
  (StyleSheet.flatten(node.props.style) ?? {}) as Record<string, unknown>;

function onPlatform<T>(os: 'ios' | 'android', run: () => T): T {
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

function sheet(props: Partial<ListProps> = {}, textScale = 1) {
  return renderWithTheme(
    <List hasDividers density="table" {...props}>
      <ListItem
        id="r0"
        label="Share"
        startContent={<ItemGlyph monogram="S" />}
        onClick={() => undefined}
      />
      <ListItem id="r1" label="Duplicate" />
    </List>,
    {textScale},
  );
}

/** The Item row's host frame: the host carrying the row's minimum height. */
const rowFrame = (tree: ReturnType<typeof renderWithTheme>, id: string) =>
  findByTestID(tree.root, id)
    .findAllByType(Item)[0]!
    .findAll(node => isHost(node) && style(node).minHeight !== undefined)[0]!;
const minHeightOf = (tree: ReturnType<typeof renderWithTheme>, id: string) =>
  Number(style(rowFrame(tree, id)).minHeight);

describe('List rowMinHeight (library addition)', () => {
  it('rows are at least the given height at the default text size', () => {
    const tree = sheet({rowMinHeight: 50});
    expect(minHeightOf(tree, 'r0')).toBe(50);
    expect(minHeightOf(tree, 'r1')).toBe(50);
  });

  it('the minimum grows with the text size (Dynamic Type), uncapped', () => {
    const at1 = minHeightOf(sheet({rowMinHeight: 50}, 1), 'r0');
    const atAX = minHeightOf(sheet({rowMinHeight: 50}, 3.1), 'r0');
    expect(atAX).toBeGreaterThan(at1);
    // The default table density at the same AX size is no taller than the explicit floor.
    expect(atAX).toBeGreaterThanOrEqual(minHeightOf(sheet({}, 3.1), 'r0'));
  });

  it('a value under the platform touch target is raised to it, with a development warning', () => {
    const warn = jest
      .spyOn(console, 'warn')
      .mockImplementation(() => undefined);
    try {
      const tree = sheet({rowMinHeight: 30});
      expect(minHeightOf(tree, 'r0')).toBe(MIN_TOUCH_TARGET);
      expect(warn).toHaveBeenCalledWith(
        expect.stringContaining('rowMinHeight 30 is under the'),
      );
    } finally {
      warn.mockRestore();
    }
  });

  it('works with the other densities (rows that have no minimum of their own)', () => {
    const tree = renderWithTheme(
      <List rowMinHeight={50}>
        <ListItem id="b0" label="Balanced" />
      </List>,
    );
    expect(minHeightOf(tree, 'b0')).toBe(50);
  });

  it('the whole row is the tap target: the frame carrying the minimum is the pressable host, with no wrapper', () => {
    const tree = sheet({rowMinHeight: 50});
    const frame = rowFrame(tree, 'r0');
    const role = frame.props.accessibilityRole ?? frame.props.role;
    expect(role).toBe('button');
    // The outermost host the row draws is that frame: no wrapper view around the pressed area.
    const firstHost = findByTestID(tree.root, 'r0')
      .findAllByType(Item)[0]!
      .findAll(node => isHost(node))[0];
    expect(firstHost).toBe(frame);
  });

  it('unset: rows keep the density (the plain table rows stay at the touch floor)', () => {
    expect(minHeightOf(sheet(), 'r0')).toBe(MIN_TOUCH_TARGET);
  });

  it('unset on iOS insetGrouped: rows keep the 52 pt default; an explicit value wins', () => {
    expect(minHeightOf(sheet({variant: 'insetGrouped'}), 'r0')).toBe(52);
    expect(
      minHeightOf(sheet({variant: 'insetGrouped', rowMinHeight: 50}), 'r0'),
    ).toBe(50);
  });

  it('Android: an explicit value applies (a 50 floor sits above the 48 dp target)', () => {
    onPlatform('android', () => {
      expect(minHeightOf(sheet({rowMinHeight: 50}), 'r0')).toBe(50);
    });
  });
});
