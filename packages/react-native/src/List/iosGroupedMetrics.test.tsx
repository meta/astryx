// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * insetGrouped's iOS metrics, from iOS 26.2 Settings (cloud capture: General, Accessibility, About): rows 52 pt at the
 * default text size (a 53 pt pitch with the hairline) growing with the text, the List inset by the layout margin from its container (20 pt in this wide test window),
 * the header in the body size. Android and the web keep the table density and no inset.
 */
import React from 'react';
import {Platform, StyleSheet} from 'react-native';
import type {ReactTestInstance} from 'react-test-renderer';
import {renderWithTheme} from '../../test/render';
import {findByTestID, isHost} from '../../test/tree';
import {Item} from '../Item/Item';
import {Text} from '../Text/Text';
import {List} from './List';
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

function grouped(textScale = 1) {
  return renderWithTheme(
    <List
      id="g"
      variant="insetGrouped"
      hasDividers
      density="table"
      header="General">
      <ListItem id="r0" label="About" />
      <ListItem id="r1" label="Software update" />
    </List>,
    {textScale},
  );
}

/** The Item row's host frame (the View carrying the row's min height). */
const rowFrame = (tree: ReturnType<typeof renderWithTheme>, id: string) =>
  findByTestID(tree.root, id)
    .findAllByType(Item)[0]!
    .findAll(node => isHost(node) && style(node).minHeight !== undefined)[0]!;

describe('insetGrouped on iOS: iOS 26 Settings metrics', () => {
  it('rows are 52 pt at the default text size and grow with it', () => {
    const at1 = Number(style(rowFrame(grouped(1), 'r0')).minHeight);
    expect(at1).toBe(52);
    const atAX = Number(style(rowFrame(grouped(3.1), 'r0')).minHeight);
    expect(atAX).toBeGreaterThan(52);
  });

  it('the List insets itself 20 pt from its container; the header is in the body size', () => {
    const tree = grouped();
    // The test window is wide (≥ 414 pt): UIKit's 20 pt layout margin.
    expect(style(findByTestID(tree.root, 'g'))).toMatchObject({
      marginHorizontal: 20,
    });
    const header = findByTestID(tree.root, 'g')
      .findAllByType(Text)
      .find(node => node.props.children === 'General')!;
    expect(header.props.type).toBe('body');
  });

  it('Android keeps the table density (no 52 pt floor), no inset, the supporting header', () => {
    onPlatform('android', () => {
      const tree = grouped();
      expect(Number(style(rowFrame(tree, 'r0')).minHeight)).toBeLessThan(52);
      expect(
        style(findByTestID(tree.root, 'g')).marginHorizontal,
      ).toBeUndefined();
      expect(
        findByTestID(tree.root, 'g')
          .findAllByType(Text)
          .find(node => node.props.children === 'General')!.props.type,
      ).toBe('supporting');
    });
  });

  it('a plain List on iOS keeps the table density', () => {
    const tree = renderWithTheme(
      <List hasDividers density="table">
        <ListItem id="p0" label="About" />
      </List>,
    );
    expect(Number(style(rowFrame(tree, 'p0')).minHeight)).toBeLessThan(52);
  });
  it('an Item drawn inside a row (its end content) gets no 52 pt floor', () => {
    const tree = renderWithTheme(
      <List variant="insetGrouped" hasDividers density="table">
        <ListItem
          id="r0"
          label="About"
          endContent={<Item id="inner" label="nested" />}
        />
      </List>,
    );
    const inner = findByTestID(tree.root, 'inner').findAll(
      node => isHost(node) && style(node).minHeight !== undefined,
    )[0];
    expect(inner === undefined || Number(style(inner).minHeight) < 52).toBe(
      true,
    );
  });
});
