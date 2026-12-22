// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Soft hyphens (U+00AD) are line-break hints for drawn text ("Accessi­bility" hyphenates at large sizes, as iOS does);
 * a screen reader never hears them: composeLabel and Item's label strip them, the drawn text keeps them.
 */
import React from 'react';
import {renderWithTheme} from '../../test/render';
import {findByTestID, isHost} from '../../test/tree';
import {composeLabel, spokenText} from '../internal/a11y';
import {List} from '../List/List';
import {ListItem} from '../List/ListItem';
import {Item} from './Item';

const SOFT = 'Accessi\u00ADbility';

describe('soft hyphens never reach a screen reader', () => {
  it('spokenText and composeLabel strip U+00AD', () => {
    expect(spokenText(SOFT)).toBe('Accessibility');
    expect(composeLabel({listSeparator: ', '}, [SOFT, 'Large\u00ADtext'])).toBe(
      'Accessibility, Largetext',
    );
  });

  it('a pressable row: its accessibility label has no U+00AD while the drawn label keeps it', () => {
    const tree = renderWithTheme(
      <List>
        <ListItem
          id="r"
          label={SOFT}
          description="Vision"
          onClick={() => undefined}
        />
      </List>,
    );
    const row = findByTestID(tree.root, 'r');
    const pressable = row.findAll(
      node => isHost(node) && node.props.accessibilityRole === 'button',
    )[0]!;
    expect(String(pressable.props.accessibilityLabel)).not.toContain('\u00AD');
    expect(String(pressable.props.accessibilityLabel)).toContain(
      'Accessibility',
    );
    const drawn = row.findAll(
      node => isHost(node) && node.props.children === SOFT,
    );
    expect(drawn.length).toBeGreaterThan(0);
  });

  it('a plain row: the drawn label keeps U+00AD and carries a spoken label without it', () => {
    const tree = renderWithTheme(<Item id="p" label={SOFT} />);
    const text = findByTestID(tree.root, 'p').findAll(
      node => isHost(node) && node.props.children === SOFT,
    )[0]!;
    expect(text.props.accessibilityLabel).toBe('Accessibility');
    const plain = renderWithTheme(<Item id="q" label="Display" />);
    const plainText = findByTestID(plain.root, 'q').findAll(
      node => isHost(node) && node.props.children === 'Display',
    )[0]!;
    expect(plainText.props.accessibilityLabel).toBeUndefined();
  });
});
