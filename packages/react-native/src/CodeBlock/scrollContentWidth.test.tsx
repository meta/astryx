// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Components that must not size themselves to their horizontal scroll content (visual audit G4): CodeBlock's surface,
 * header and Copy button grew to the longest code line (VA-8: 572 pt, Copy at x 582 on a 402 pt screen) and TextArea's
 * field to its unwrapped placeholder (VA-9). React Native's layout engine does not run in these tests, so they check
 * the structure and the flex rules that decide the intrinsic width: only the code lines sit in the horizontal
 * scroller, and the column holding it (or the text area's input) has `width: 0` (Yoga's basis even while the row's
 * width is unknown; a flex basis is ignored then) and no minimum width, so its content cannot widen the component. The simulator captures measure the frames.
 */
import React from 'react';
import type {ReactTestInstance} from 'react-test-renderer';
import {flattenedStyle, renderWithTheme} from '../../test/render';
import {findByTestID} from '../../test/tree';
import {TextArea} from '../TextArea/TextArea';
import {CodeBlock} from './CodeBlock';

const LONG = `const veryLongIdentifierName = computeSomethingWithAVeryLongFunctionName(argumentNumberOne, argumentNumberTwo, three);\nexport default veryLongIdentifierName;`;

const hosts = (root: ReactTestInstance) =>
  root.findAll(node => typeof node.type === 'string');
const horizontalScroller = (root: ReactTestInstance) =>
  hosts(root).find(node => node.props.horizontal === true);
const isInside = (node: ReactTestInstance, ancestor: ReactTestInstance) => {
  for (let n: ReactTestInstance | null = node; n; n = n.parent) {
    if (n === ancestor) {
      return true;
    }
  }
  return false;
};

describe('CodeBlock: only the lines scroll; a fill block is as wide as its parent (VA-8)', () => {
  it('the header (title, Copy) is outside the horizontal scroller; the column around it adds no width', () => {
    const tree = renderWithTheme(
      <CodeBlock
        id="cb"
        code={LONG}
        language="tsx"
        title="steps.ts"
        width="fill"
      />,
    );
    const root = findByTestID(tree.root, 'cb');
    const scroller = horizontalScroller(root)!;
    expect(scroller).toBeDefined();
    const copy = hosts(root).find(
      node => node.props.accessibilityRole === 'button',
    )!;
    expect(isInside(copy, scroller)).toBe(false);
    // The column that holds the scroller: a zero width basis, no minimum width, so the longest line cannot widen it.
    let column: ReactTestInstance | null = scroller.parent;
    while (
      column &&
      !(
        typeof column.type === 'string' && flattenedStyle(column).flexGrow === 1
      )
    ) {
      column = column.parent;
    }
    expect(flattenedStyle(column!)).toMatchObject({
      flexGrow: 1,
      flexShrink: 1,
      width: 0,
      minWidth: 0,
    });
    // The surface stretches to its parent and never exceeds it.
    expect(flattenedStyle(root)).toMatchObject({
      alignSelf: 'stretch',
      maxWidth: '100%',
    });
  });

  it('content (core fit-content): as wide as the longest line, never wider than the parent', () => {
    const tree = renderWithTheme(
      <CodeBlock id="cb" code={LONG} language="tsx" />,
    );
    const root = findByTestID(tree.root, 'cb');
    expect(flattenedStyle(root)).toMatchObject({
      alignSelf: 'flex-start',
      maxWidth: '100%',
    });
    let column: ReactTestInstance | null = horizontalScroller(root)!.parent;
    while (
      column &&
      !(
        typeof column.type === 'string' && flattenedStyle(column).flexGrow === 1
      )
    ) {
      column = column.parent;
    }
    expect(flattenedStyle(column!).width).toBeUndefined();
  });
});

describe('TextArea: the field is as wide as its parent, never its placeholder (VA-9)', () => {
  it('the input column has a zero flex basis and no minimum width inside the control box', () => {
    const tree = renderWithTheme(
      <TextArea
        id="ta"
        label="Describe the issue"
        placeholder="What happened, and what did you expect to happen instead of that?"
        value=""
        onChange={() => undefined}
      />,
    );
    const input = hosts(tree.root).find(node => node.props.multiline === true)!;
    const column = input.parent!;
    let host: ReactTestInstance | null = column;
    while (host && typeof host.type !== 'string') {
      host = host.parent;
    }
    expect(flattenedStyle(host!)).toMatchObject({
      flexGrow: 1,
      flexShrink: 1,
      width: 0,
      minWidth: 0,
      alignSelf: 'stretch',
    });
    expect(flattenedStyle(input)).toMatchObject({minWidth: 0, flexShrink: 1});
  });
});
